const { showTheme } = require('../../shared/theme')

const { readEntries, writeEntries, localDateTime } = require('../../shared/entries')
const { maxPhotos, maxPhotoBytes, persistPhotos, removePhotos, previewPhotos } = require('../../shared/photos')
const emptyForm = { draft: '', tagInput: '', photos: [], mood: '', editingId: null, message: '' }
const moods = ['平静', '开心', '期待', '低落', '焦虑', '疲惫']

Page({
  data: {
    theme: 'forest',
    ...emptyForm,
    moods, maxPhotos, choosingPhoto: false,
    entries: []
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
  updateTags(event) {
    this.setData({ tagInput: event.detail.value, message: '' })
  },
  selectMood(event) {
    const { mood } = event.currentTarget.dataset
    this.setData({ mood: this.data.mood === mood ? '' : mood })
  },
  choosePhotos() {
    const remaining = maxPhotos - this.data.photos.length
    if (this.data.choosingPhoto || remaining <= 0) return

    this.setData({ choosingPhoto: true, message: '' })
    wx.chooseMedia({
      count: remaining,
      mediaType: ['image'],
      sourceType: ['album'],
      sizeType: ['compressed'],
      success: result => {
        const photos = result.tempFiles.slice(0, remaining)
        const accepted = photos.filter(photo => photo.size <= maxPhotoBytes)
        this.setData({
          photos: [...this.data.photos, ...accepted.map(photo => ({ path: photo.tempFilePath, temporary: true }))],
          message: accepted.length < photos.length ? '超过 5 MB 的照片未添加。' : ''
        })
      },
      fail: error => {
        if (!error.errMsg.includes('cancel')) {
          this.setData({ message: '无法选择照片，请检查微信的相册权限后重试。' })
        }
      },
      complete: () => this.setData({ choosingPhoto: false })
    })
  },
  removeDraftPhoto(event) {
    const { index } = event.currentTarget.dataset
    this.setData({ photos: this.data.photos.filter((_, position) => position !== index) })
  },
  previewPhotos,
  editEntry(event) {
    if (this.data.draft.trim() || this.data.mood || this.data.tagInput.trim() || this.data.photos.length) {
      wx.showToast({ title: '请先保存或清空当前草稿', icon: 'none' })
      return
    }
    const id = event.currentTarget.dataset.id
    const entry = this.data.entries.find(item => item.id === id)
    if (!entry) return

    this.setData({ editingId: id, draft: entry.text, mood: entry.mood || '', tagInput: (entry.tags || []).join('，'), photos: (entry.photos || []).map(path => ({ path, temporary: false })), message: '' })
    wx.pageScrollTo({ selector: '#entry-form' })
  },
  cancelEdit() {
    this.setData(emptyForm)
  },
  deleteEntry(event) {
    const id = event.currentTarget.dataset.id
    wx.showModal({
      title: '删除这条日记？',
      content: '删除后无法恢复。',
      confirmText: '删除',
      success: result => {
        if (!result.confirm) return

        try {
          const records = readEntries()
          const removed = records.find(entry => entry.id === id)
          const entries = records.filter(entry => entry.id !== id)
          writeEntries(entries)
          removePhotos(removed?.photos || [])
          this.setData({ entries })
        } catch (error) {
          wx.showToast({ title: '删除失败，请重试', icon: 'none' })
        }
      }
    })
  },
  saveEntry() {
    const text = this.data.draft.trim()
    if (this.data.choosingPhoto) return
    if (!text && !this.data.photos.length) {
      this.setData({ message: '写一点内容或添加照片后再保存。' })
      return
    }

    const tags = [...new Set(this.data.tagInput.split(/[,，、]/).map(tag => tag.trim()).filter(Boolean))]
    if (tags.length > 8 || tags.some(tag => Array.from(tag).length > 16)) {
      this.setData({ message: '最多添加 8 个标签，每个标签最多 16 个字。' })
      return
    }
    const { editingId, mood, photos } = this.data
    const created = []
    let removedPhotos = []
    let entries
    try {
      entries = readEntries()
      if (editingId === null) {
        const now = new Date()
        let id = now.getTime()
        while (entries.some(entry => entry.id === id)) id += 1
        entries = [{ id, text, mood, tags, photos: persistPhotos(photos, created), date: localDateTime(now) }, ...entries]
      } else {
        const index = entries.findIndex(entry => entry.id === editingId)
        if (index === -1) {
          this.setData({ message: '这条日记已不存在。' })
          return
        }
        const savedPhotos = persistPhotos(photos, created)
        removedPhotos = (entries[index].photos || []).filter(path => !savedPhotos.includes(path))
        entries[index] = { ...entries[index], text, mood, tags, photos: savedPhotos }
      }
      writeEntries(entries)
    } catch (error) {
      removePhotos(created)
      this.setData({ message: '保存失败，草稿还在，请稍后重试。' })
      return
    }

    removePhotos(removedPhotos)
    this.setData({ ...emptyForm, entries })
    wx.showToast({ title: '已保存到本机', icon: 'success' })
  }
})

