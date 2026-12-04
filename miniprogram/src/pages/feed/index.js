const { showTheme } = require('../../shared/theme')

const storageKey = 'only-me-mp:entries'
const moods = ['平静', '开心', '期待', '低落', '焦虑', '疲惫']

function readEntries() {
  const value = wx.getStorageSync(storageKey)
  if (value === '') return []
  if (!Array.isArray(value)) throw new Error('Invalid entries storage')
  return value
}

function localDateTime(date) {
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

Page({
  data: {
    theme: 'forest',
    draft: '',
    moods,
    mood: '',
    entries: [],
    message: ''
  },
  onShow() {
    showTheme.call(this)
    try {
      this.setData({ entries: readEntries(), message: '' })
    } catch (error) {
      this.setData({ message: '暂时无法读取本机记录，请稍后重试。' })
    }
  },
  updateDraft(event) {
    this.setData({ draft: event.detail.value, message: '' })
  },
  selectMood(event) {
    const { mood } = event.currentTarget.dataset
    this.setData({ mood: this.data.mood === mood ? '' : mood })
  },
  saveEntry() {
    const text = this.data.draft.trim()
    if (!text) {
      this.setData({ message: '先写一点内容再保存。' })
      return
    }

    const now = new Date()
    let entries
    try {
      entries = readEntries()
      let id = now.getTime()
      while (entries.some(entry => entry.id === id)) id += 1
      entries = [{ id, text, mood: this.data.mood, date: localDateTime(now) }, ...entries]
      wx.setStorageSync(storageKey, entries)
    } catch (error) {
      this.setData({ message: '保存失败，草稿还在，请稍后重试。' })
      return
    }

    this.setData({ entries, draft: '', mood: '', message: '' })
    wx.showToast({ title: '已保存到本机', icon: 'success' })
  }
})
