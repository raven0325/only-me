const { showTheme } = require('../../shared/theme')

const { readEntries, writeEntries, localDateTime } = require('../../shared/entries')
const { maxPhotos, maxPhotoBytes, maxVideoBytes, persistAttachments, removeAttachments, previewPhotos, previewVideo } = require('../../shared/photos')
const { startRecording, stopRecording, stopVoice, toggleVoice } = require('../../shared/voice')
const liveLocation = require('../../shared/location')
const emptyForm = { draft: '', tagInput: '', photos: [], video: null, voice: null, location: null, mood: '', editingId: null, message: '' }
const moods = ['平静', '开心', '期待', '低落', '焦虑', '疲惫']

Page({
  data: {
    theme: 'forest',
    ...emptyForm,
    moods, maxPhotos, composerOpen: false, choosingMedia: false, recording: '', playingVoice: '',
    locationStatus: 'off', livePosition: null, positionLabel: '', todayLabel: '',
    entries: [], hasEntries: false
  },
  onShow() {
    showTheme.call(this)
    const date = new Date()
    const weekdays = ['日', '一', '二', '三', '四', '五', '六']
    this.setData({ todayLabel: date.getMonth() + 1 + '月' + date.getDate() + '日　周' + weekdays[date.getDay()] })
    this.unsubscribeLocation = liveLocation.subscribe(({ status, current }) => {
      const positionLabel = current ? current.latitude.toFixed(4) + ', ' + current.longitude.toFixed(4) : ''
      this.setData({ locationStatus: status, livePosition: current, positionLabel })
    })
    try {
      const entries = readEntries()
      this.setData({ entries, hasEntries: Boolean(entries.length), message: '' })
    } catch (error) {
      this.setData({ message: '暂时无法读取本机记录，请稍后重试。' })
    }
  },
  enableLocation: liveLocation.enableFromUser,
  disableLocation: liveLocation.disable,
  attachLocation() {
    const { livePosition } = this.data
    if (livePosition) this.setData({ location: { ...livePosition } })
  },
  removeDraftLocation() {
    this.setData({ location: null })
  },
  onHide() {
    this.unsubscribeLocation?.()
    stopRecording(this)
    stopVoice.call(this)
  },
  onUnload() {
    this.unsubscribeLocation?.()
    stopRecording(this)
    this.voicePageClosed = true
    stopVoice.call(this, false)
  },
  startVoiceRecording() {
    if (this.data.voice || this.data.choosingMedia || this.data.recording) return
    stopVoice.call(this)
    startRecording(this)
  },
  stopVoiceRecording() {
    stopRecording(this)
  },
  removeDraftVoice() {
    stopVoice.call(this)
    this.setData({ voice: null })
  },
  toggleVoice,
  openComposer() {
    this.setData({ composerOpen: true }, () => wx.pageScrollTo({ selector: '#entry-form', offsetTop: -12 }))
  },
  closeComposer() {
    if (this.data.recording || this.data.choosingMedia) return
    stopVoice.call(this)
    if (this.data.editingId !== null) {
      this.cancelEdit()
    } else {
      this.setData({ composerOpen: false })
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
    if (this.data.choosingMedia || this.data.recording || remaining <= 0) return

    this.setData({ choosingMedia: true, message: '' })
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
      complete: () => this.setData({ choosingMedia: false })
    })
  },
  removeDraftPhoto(event) {
    const { index } = event.currentTarget.dataset
    this.setData({ photos: this.data.photos.filter((_, position) => position !== index) })
  },
  chooseVideo() {
    if (this.data.choosingMedia || this.data.recording || this.data.video) return

    this.setData({ choosingMedia: true, message: '' })
    wx.chooseMedia({
      count: 1,
      mediaType: ['video'],
      sourceType: ['album'],
      success: result => {
        const [video] = result.tempFiles
        if (!video) return
        if (video.size > maxVideoBytes) {
          this.setData({ message: '请选不超过 15 MB 的视频。' })
          return
        }
        this.setData({ video: { path: video.tempFilePath, temporary: true, video: true } })
      },
      fail: error => {
        if (!error.errMsg.includes('cancel')) {
          this.setData({ message: '无法选择视频，请检查微信的相册权限后重试。' })
        }
      },
      complete: () => this.setData({ choosingMedia: false })
    })
  },
  removeDraftVideo() {
    this.setData({ video: null })
  },
  previewPhotos,
  previewVideo,
  editEntry(event) {
    if (this.data.draft.trim() || this.data.mood || this.data.tagInput.trim() || this.data.photos.length || this.data.video || this.data.voice || this.data.location) {
      wx.showToast({ title: '请先保存或清空当前草稿', icon: 'none' })
      return
    }
    const id = event.currentTarget.dataset.id
    const entry = this.data.entries.find(item => item.id === id)
    if (!entry) return

    this.setData({ composerOpen: true, editingId: id, draft: entry.text, mood: entry.mood || '', tagInput: (entry.tags || []).join('，'), photos: (entry.photos || []).map(path => ({ path, temporary: false })), video: entry.video ? { path: entry.video, temporary: false, video: true } : null, voice: entry.voice ? { path: entry.voice, temporary: false, voice: true } : null, location: entry.location || null, message: '' }, () => wx.pageScrollTo({ selector: '#entry-form', offsetTop: -12 }))
  },
  cancelEdit() {
    this.setData({ ...emptyForm, composerOpen: false })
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
          removeAttachments([...(removed?.photos || []), ...(removed?.video ? [removed.video] : []), ...(removed?.voice ? [removed.voice] : [])])
          this.setData({ entries, hasEntries: Boolean(entries.length) })
        } catch (error) {
          wx.showToast({ title: '删除失败，请重试', icon: 'none' })
        }
      }
    })
  },
  saveEntry() {
    const text = this.data.draft.trim()
    if (this.data.choosingMedia || this.data.recording) return
    if (!text && !this.data.photos.length && !this.data.video && !this.data.voice) {
      this.setData({ message: '写一点内容或添加附件后再保存。' })
      return
    }

    const tags = [...new Set(this.data.tagInput.split(/[,，、]/).map(tag => tag.trim()).filter(Boolean))]
    if (tags.length > 8 || tags.some(tag => Array.from(tag).length > 16)) {
      this.setData({ message: '最多添加 8 个标签，每个标签最多 16 个字。' })
      return
    }
    const { editingId, mood, photos, video, voice, location } = this.data
    const created = []
    let removedAttachments = []
    let entries
    try {
      entries = readEntries()
      const savedPhotos = persistAttachments(photos, created)
      const savedVideo = video ? persistAttachments([video], created)[0] : ''
      const savedVoice = voice ? persistAttachments([voice], created)[0] : ''
      if (editingId === null) {
        const now = new Date()
        let id = now.getTime()
        while (entries.some(entry => entry.id === id)) id += 1
        entries = [{ id, text, mood, tags, photos: savedPhotos, video: savedVideo, voice: savedVoice, location, date: localDateTime(now) }, ...entries]
      } else {
        const index = entries.findIndex(entry => entry.id === editingId)
        if (index === -1) {
          removeAttachments(created)
          this.setData({ message: '这条日记已不存在。' })
          return
        }
        removedAttachments = (entries[index].photos || []).filter(path => !savedPhotos.includes(path))
        const previousVideo = entries[index].video
        if (previousVideo && previousVideo !== savedVideo) removedAttachments.push(previousVideo)
        const previousVoice = entries[index].voice
        if (previousVoice && previousVoice !== savedVoice) removedAttachments.push(previousVoice)
        entries[index] = { ...entries[index], text, mood, tags, photos: savedPhotos, video: savedVideo, voice: savedVoice, location }
      }
      writeEntries(entries)
    } catch (error) {
      removeAttachments(created)
      this.setData({ message: '保存失败，草稿还在，请稍后重试。' })
      return
    }

    stopVoice.call(this)
    removeAttachments(removedAttachments)
    this.setData({ ...emptyForm, entries, hasEntries: true, composerOpen: false })
    wx.showToast({ title: '已保存到本机', icon: 'success' })
  }
})

