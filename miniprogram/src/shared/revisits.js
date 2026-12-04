const { localDateTime } = require('./entries')

const storageKey = 'only-me-mp:revisits'
const revisitDays = [1, 2, 3, 4, 5, 6, 7]

function todayKey(now = new Date()) {
  return localDateTime(now).slice(0, 10)
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function dueDateFor(date, days = 7) {
  if (!revisitDays.includes(days)) throw new Error('请选择 1–7 天后的回访日期。')
  const due = new Date(date + 'T00:00:00Z')
  due.setUTCDate(due.getUTCDate() + days)
  return due.toISOString().slice(0, 10)
}

function validText(value, maxLength) {
  return typeof value === 'string' && Boolean(value.trim()) && value.length <= maxLength
}

function normalizeRevisit(record) {
  if (!record) throw new Error('回访记录格式不正确。')
  const { id, title, firstText, createdDate, dueDate, secondText = '', reviewedDate = '' } = record
  if (!Number.isSafeInteger(id) || id <= 0 || !validText(title, 40) || !validText(firstText, 2000) ||
      !validDate(createdDate) || !validDate(dueDate) || dueDate < dueDateFor(createdDate, 1) || dueDate > dueDateFor(createdDate, 7) ||
      (secondText ? !validText(secondText, 2000) || !validDate(reviewedDate) || reviewedDate < dueDate :
        secondText !== '' || reviewedDate !== '')) {
    throw new Error('回访记录格式不正确。')
  }
  return { id, title, firstText, createdDate, dueDate, secondText, reviewedDate }
}

function readRevisits() {
  const value = wx.getStorageSync(storageKey)
  if (value === '') return []
  if (!Array.isArray(value)) throw new Error('暂时无法读取回访记录。')
  return value
}

function writeRevisits(revisits) {
  wx.setStorageSync(storageKey, revisits)
}

function revisitStatus(record, today) {
  if (record.reviewedDate) return 'done'
  return record.dueDate <= today ? 'due' : 'waiting'
}

function createRevisit(title, firstText, days = 7, now = new Date()) {
  if (!validText(title, 40) || !validText(firstText, 2000)) {
    throw new Error('请填写 40 字以内的标题和 2000 字以内的想法。')
  }
  const revisits = readRevisits()
  let id = now.getTime()
  while (revisits.some(record => record.id === id)) id += 1
  const createdDate = todayKey(now)
  const record = normalizeRevisit({
    id, title: title.trim(), firstText: firstText.trim(), createdDate, dueDate: dueDateFor(createdDate, days)
  })
  writeRevisits([record, ...revisits])
  return record
}

function completeRevisit(id, secondText, now = new Date()) {
  if (!validText(secondText, 2000)) throw new Error('请先写下现在的想法，最多 2000 字。')
  const revisits = readRevisits()
  const index = revisits.findIndex(record => record.id === id)
  if (index === -1) throw new Error('这条回访已不存在。')
  const record = revisits[index]
  const reviewedDate = todayKey(now)
  const status = revisitStatus(record, reviewedDate)
  if (status !== 'due') throw new Error(status === 'done' ? '这条回访已经完成。' : '还没到约定的回访日期。')
  const completed = normalizeRevisit({ ...record, secondText: secondText.trim(), reviewedDate })
  writeRevisits(revisits.map((record, position) => position === index ? completed : record))
  return completed
}

function deleteRevisit(id) {
  writeRevisits(readRevisits().filter(record => record.id !== id))
}

module.exports = { revisitDays, todayKey, dueDateFor, normalizeRevisit, readRevisits, writeRevisits, revisitStatus, createRevisit, completeRevisit, deleteRevisit }
