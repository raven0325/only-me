const { readEntries, writeEntries, readLetters, writeLetters } = require('./entries')
const { managedAttachment, attachmentPath, removeAttachments, maxPhotos, maxPhotoBytes, maxVideoBytes } = require('./photos')

const { readRevisits, writeRevisits, normalizeRevisit } = require('./revisits')

const archiveType = 'only-me-mini-backup'
const archiveVersion = 1
const maxArchiveBytes = 36 * 1024 * 1024
const maxMediaBytes = 24 * 1024 * 1024
const formats = {
  photo: { extension: /^\.(?:jpe?g|png|webp|gif|heic)$/i, max: maxPhotoBytes },
  video: { extension: /^\.(?:mp4|mov|m4v|webm)$/i, max: maxVideoBytes },
  voice: { extension: /^\.(?:mp3|m4a|aac|wav|ogg)$/i, max: maxPhotoBytes }
}

function invalid() {
  throw new Error('备份格式不正确或版本不受支持。')
}

function dateIsValid(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function safeText(value, length) {
  return typeof value === 'string' && value.length <= length
}

function archiveAttachment(media, format, budget) {
  if (!media || typeof media.extension !== 'string' || !format.extension.test(media.extension) ||
      typeof media.data !== 'string' || !media.data.length ||
      media.data.length > Math.ceil(format.max / 3) * 4 ||
      media.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(media.data)) invalid()
  const bytes = media.data.length / 4 * 3 - (media.data.endsWith('==') ? 2 : media.data.endsWith('=') ? 1 : 0)
  budget.bytes += bytes
  if (bytes > format.max || budget.bytes > maxMediaBytes) invalid()
  return { extension: media.extension.toLowerCase(), data: media.data }
}

function archiveDiary(entry, budget) {
  if (!entry || !Number.isSafeInteger(entry.id) || entry.id <= 0 ||
      !safeText(entry.text, 2000) || !safeText(entry.mood || '', 30) ||
      typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d$/.test(entry.date) ||
      !dateIsValid(entry.date.slice(0, 10))) invalid()
  const tags = entry.tags ?? []
  const photos = entry.photos ?? []
  if (!Array.isArray(tags) || tags.length > 8 ||
      tags.some(tag => typeof tag !== 'string' || !tag.trim() || Array.from(tag).length > 20) ||
      !Array.isArray(photos) || photos.length + Number(Boolean(entry.video)) + Number(Boolean(entry.voice)) > maxPhotos) invalid()
  const comments = entry.comments ?? []
  if (!Array.isArray(comments) || comments.length > 100 ||
      (entry.moodIcon != null && !safeText(entry.moodIcon, 8)) ||
      (entry.moodColor && !/^#[0-9a-f]{6}$/i.test(entry.moodColor))) invalid()
  const ids = new Set()
  const safeComments = comments.map(comment => {
    if (!comment || !Number.isSafeInteger(comment.id) || comment.id <= 0 || ids.has(comment.id) ||
        !safeText(comment.text, 1000) || !comment.text.trim() ||
        typeof comment.date !== 'string' || !/^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d$/.test(comment.date) ||
        !dateIsValid(comment.date.slice(0, 10))) invalid()
    ids.add(comment.id)
    return { id: comment.id, text: comment.text, date: comment.date }
  })
  let location = null
  if (entry.location != null) {
    const { latitude, longitude, system, name = '' } = entry.location
    const hasCoords = Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
      Number.isFinite(longitude) && Math.abs(longitude) <= 180
    if (!safeText(name, 100) || (!hasCoords && (!name.trim() || latitude != null || longitude != null)) ||
        (system != null && system !== 'gcj02' && system !== 'wgs84')) invalid()
    location = { ...(name ? { name } : {}), ...(hasCoords ? { latitude, longitude, ...(system ? { system } : {}) } : {}) }
  }
  return {
    id: entry.id, date: entry.date, text: entry.text, mood: entry.mood || '', tags,
    moodIcon: entry.moodIcon || '', moodColor: entry.moodColor || '', pin: entry.pin === true, star: entry.star === true, comments: safeComments,
    location,
    photos: photos.map(photo => archiveAttachment(photo, formats.photo, budget)),
    video: entry.video ? archiveAttachment(entry.video, formats.video, budget) : null,
    voice: entry.voice ? archiveAttachment(entry.voice, formats.voice, budget) : null
  }
}

function validateArchive(data) {
  if (!data || data.type !== archiveType || data.version !== archiveVersion ||
      !Array.isArray(data.entries) || !Array.isArray(data.letters)) invalid()
  const budget = { bytes: 0 }
  const entries = data.entries.map(entry => archiveDiary(entry, budget))
  const letters = data.letters.map(letter => {
    if (!letter || !Number.isSafeInteger(letter.id) || letter.id <= 0 ||
        !safeText(letter.text, 2000) || !letter.text.trim() ||
        typeof letter.openingDate !== 'string' || !dateIsValid(letter.openingDate)) invalid()
    const { id, text, openingDate } = letter
    return { id, text, openingDate }
  })
  const sourceRevisits = data.revisits ?? []
  if (!Array.isArray(sourceRevisits)) invalid()
  return { entries, letters, revisits: sourceRevisits.map(normalizeRevisit) }
}

function makeArchive() {
  const fs = wx.getFileSystemManager()
  let totalBytes = 0
  function encode(path, format) {
    if (!path) return null
    const extension = path.match(/\.[a-z0-9]+$/i)?.[0]
    if (!managedAttachment(path) || !extension || !format.extension.test(extension)) {
      throw new Error('发现无法备份的附件，未生成不完整的备份。')
    }
    const { size } = fs.statSync(path)
    totalBytes += size
    if (size > format.max || totalBytes > maxMediaBytes) {
      throw new Error('媒体附件合计超过 24 MB，或单个附件超过限制。')
    }
    return { extension, data: fs.readFileSync(path, 'base64') }
  }
  const entries = readEntries().map(entry => ({
    ...entry,
    photos: (entry.photos || []).map(path => encode(path, formats.photo)),
    video: encode(entry.video, formats.video),
    voice: encode(entry.voice, formats.voice)
  }))
  const archive = { type: archiveType, version: archiveVersion, ...validateArchive({ type: archiveType, version: archiveVersion, entries, letters: readLetters(), revisits: readRevisits() }) }
  return JSON.stringify(archive)
}

function readBackupDocument(file, sizeLimit = maxArchiveBytes) {
  const fs = wx.getFileSystemManager()
  if (fs.statSync(file).size > sizeLimit) throw new Error('备份文件过大，无法读取。')
  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    invalid()
  }
  return parsed
}

function newRecords(existing, incoming) {
  const ids = new Set(existing.map(record => record.id))
  return incoming.filter(record => {
    if (ids.has(record.id)) return false
    ids.add(record.id)
    return true
  })
}

function mergeArchive(archive) {
  const existingEntries = readEntries()
  const existingLetters = readLetters()
  const incomingRevisits = archive.revisits || []
  const existingRevisits = incomingRevisits.length ? readRevisits() : []
  const newRevisits = newRecords(existingRevisits, incomingRevisits)
  const newEntries = newRecords(existingEntries, archive.entries)
  const newLetters = newRecords(existingLetters, archive.letters)
  const created = []
  const fs = wx.getFileSystemManager()
  function decode(media) {
    if (!media) return ''
    const path = attachmentPath(fs, media.extension)
    created.push(path)
    fs.writeFileSync(path, media.data, 'base64')
    return path
  }
  try {
    if (newEntries.length) {
      const restored = newEntries.map(entry => ({
        ...entry, photos: entry.photos.map(decode), video: decode(entry.video), voice: decode(entry.voice)
      }))
      writeEntries([...existingEntries, ...restored].sort((a, b) => b.id - a.id))
    }
  } catch (error) {
    removeAttachments(created)
    throw new Error('日记恢复失败，原记录已保留。请确认本机空间后重试。')
  }
  let letterError = false
  try {
    if (newLetters.length) writeLetters([...existingLetters, ...newLetters].sort((a, b) => b.id - a.id))
  } catch (error) {
    letterError = true
  }
  let revisitError = false
  try {
    if (newRevisits.length) writeRevisits([...existingRevisits, ...newRevisits].sort((a, b) => b.id - a.id))
  } catch (error) {
    revisitError = true
  }
  return {
    entries: newEntries.length, letters: letterError ? 0 : newLetters.length,
    revisits: revisitError ? 0 : newRevisits.length,
    skipped: archive.entries.length + archive.letters.length + incomingRevisits.length -
      newEntries.length - newLetters.length - newRevisits.length,
    letterError, revisitError
  }
}

module.exports = { archiveType, archiveVersion, makeArchive, readBackupDocument, validateArchive, mergeArchive }
