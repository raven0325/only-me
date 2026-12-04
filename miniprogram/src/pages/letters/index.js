const { showTheme } = require('../../shared/theme')
const { localDateTime } = require('../../shared/entries')

const storageKey = 'only-me-mp:letters'

function readLetters() {
  const saved = wx.getStorageSync(storageKey)
  if (saved === '') return []
  if (!Array.isArray(saved)) throw new Error('Invalid letter storage')
  return saved
}

function dateString(date) {
  return localDateTime(date).slice(0, 10)
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

Page({
  data: {
    theme: 'forest', draft: '', openingDate: '', earliestDate: '',
    pending: [], available: [], message: ''
  },
  onShow() {
    showTheme.call(this)
    this.refresh()
  },
  refresh() {
    const tomorrow = new Date()
    const today = dateString(tomorrow)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const earliestDate = dateString(tomorrow)
    const openingDate = this.data.openingDate >= earliestDate ? this.data.openingDate : earliestDate
    try {
      const letters = readLetters()
      const pending = letters.filter(letter => letter.openingDate > today).map(({ id, openingDate }) => ({ id, openingDate }))
      const available = letters.filter(letter => letter.openingDate <= today)
      this.setData({ earliestDate, openingDate, pending, available, message: '' })
    } catch (error) {
      this.setData({ pending: [], available: [], message: '暂时无法读取本机未来信。' })
    }
  },
  updateDraft(event) {
    this.setData({ draft: event.detail.value, message: '' })
  },
  selectDate(event) {
    this.setData({ openingDate: event.detail.value, message: '' })
  },
  saveLetter() {
    const text = this.data.draft.trim()
    const { openingDate } = this.data
    const now = new Date()
    if (!text) {
      this.setData({ message: '先写一点内容再封存。' })
      return
    }
    if (!isValidDate(openingDate) || openingDate <= dateString(now)) {
      this.setData({ message: '请选择明天或之后的开启日期。' })
      return
    }

    try {
      const letters = readLetters()
      let id = now.getTime()
      while (letters.some(letter => letter.id === id)) id += 1
      wx.setStorageSync(storageKey, [{ id, text, openingDate }, ...letters])
    } catch (error) {
      this.setData({ message: '未能封存，草稿已保留，请稍后重试。' })
      return
    }
    this.setData({ draft: '' })
    this.refresh()
    wx.showToast({ title: '已封存到本机', icon: 'success' })
  },
  deleteLetter(event) {
    const { id } = event.currentTarget.dataset
    wx.showModal({
      title: '删除这封信？',
      content: '删除后无法恢复。',
      confirmText: '删除',
      success: ({ confirm }) => {
        if (!confirm) return
        try {
          const letters = readLetters().filter(letter => letter.id !== id)
          wx.setStorageSync(storageKey, letters)
          this.refresh()
        } catch (error) {
          this.setData({ message: '删除失败，请稍后重试。' })
        }
      }
    })
  }
})
