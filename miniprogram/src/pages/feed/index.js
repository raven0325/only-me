const { showTheme } = require('../../shared/theme')

const { readEntries, writeEntries, localDateTime } = require('../../shared/entries')
const { maxPhotos, maxPhotoBytes, maxVideoBytes, persistAttachments, removeAttachments, previewPhotos, previewVideo } = require('../../shared/photos')
const { startRecording, stopRecording, stopVoice, toggleVoice } = require('../../shared/voice')
const liveLocation = require('../../shared/location')
const { openPoster, standardMoods, splitTags, moodCatalog, rankedEntries, suggestedTags, openTagSearch } = require('../../shared/diary')
const { readRevisits, todayKey, revisitStatus } = require('../../shared/revisits')
const emptyForm = {
  draft: '', tagInput: '', photos: [], video: null, voice: null, location: null, locationName: '',
  recordDate: '', recordTime: '', mood: '', moodIcon: '', moodColor: '',
  customMoodOpen: false, moodName: '', moodSymbolIndex: 0, moodHex: '#75695c',
  editingId: null, message: ''
}
const moodSymbols = ['✧', '♡', '☀', '☾', '♧', '♢', 'ϟ', '☁', '❀', '♪', '∞', '○', '△', '☆']
const batchSize = 20

Page({
  openPoster,
  data: {
    theme: 'forest',
    ...emptyForm,
    moods: standardMoods, moodSymbols, maxPhotos, composerOpen: false, choosingMedia: false, recording: '', playingVoice: '',
    locationStatus: 'off', livePosition: null, positionLabel: '', todayLabel: '', dueRevisits: 0,
    entries: [], visibleEntries: [], hasEntries: false, favoritesOnly: false, shown: batchSize, hasMore: false, tagSuggestions: []
  },
  onShow() {
    showTheme.call(this)
    const date = new Date()
    const weekdays = ['日', '一', '二', '三', '四', '五', '六']
    this.setData({ todayLabel: date.getMonth() + 1 + '月' + date.getDate() + '日　周' + weekdays[date.getDay()] })
    try {
      const today = todayKey(date)
      const dueRevisits = readRevisits().filter(record => revisitStatus(record, today) === 'due').length
      this.setData({ dueRevisits })
    } catch (error) {
      this.setData({ dueRevisits: 0 })
    }
    this.unsubscribeLocation = liveLocation.subscribe(({ status, current }) => {
      const positionLabel = current ? current.latitude.toFixed(4) + ', ' + current.longitude.toFixed(4) : ''
      this.setData({ locationStatus: status, livePosition: current, positionLabel })
    })
    try {
      const entries = readEntries()
      this.updateTimeline(entries)
      this.setData({ message: '' })
    } catch (error) {
      this.setData({ message: '暂时无法读取本机记录，请稍后重试。' })
    }
  },
  updateTimeline(entries = this.data.entries) {
    const matching = rankedEntries(this.data.favoritesOnly ? entries.filter(entry => entry.star) : entries)
    this.setData({
      entries, visibleEntries: matching.slice(0, this.data.shown), hasEntries: Boolean(matching.length),
      hasMore: matching.length > this.data.shown, moods: moodCatalog(entries), tagSuggestions: suggestedTags(entries)
    })
  },
  toggleFavorites() {
    this.setData({ favoritesOnly: !this.data.favoritesOnly, shown: batchSize })
    this.updateTimeline()
  },
  showMore() {
    this.setData({ shown: this.data.shown + batchSize })
    this.updateTimeline()
  },
  openTagSearch,
  changeEntry(id, update) {
    try {
      const entries = readEntries()
      const index = entries.findIndex(entry => entry.id === id)
      if (index < 0) return
      entries[index] = update(entries[index])
      writeEntries(entries)
      this.updateTimeline(entries)
    } catch (error) {
      wx.showToast({ title: '更新失败，请重试', icon: 'none' })
    }
  },
  toggleEntryFlag(event) {
    const { id, flag } = event.currentTarget.dataset
    if (flag === 'pin' || flag === 'star') this.changeEntry(id, entry => ({ ...entry, [flag]: !entry[flag] }))
  },
  showEntryActions(event) {
    const { id } = event.currentTarget.dataset
    const entry = this.data.entries.find(item => item.id === id)
    if (!entry) return

    const actions = [
      { label: entry.pin ? '取消置顶' : '置顶', run: () => this.changeEntry(id, item => ({ ...item, pin: !item.pin })) },
      { label: '情绪海报', run: () => this.openPoster(event) },
      { label: '删除日记', run: () => this.deleteEntry(event) }
    ]
    wx.showActionSheet({
      itemList: actions.map(action => action.label),
      success: ({ tapIndex }) => actions[tapIndex]?.run()
    })
  },
  appendThought(event) {
    const { id } = event.currentTarget.dataset
    wx.showModal({
      title: '追加想法',
      editable: true,
      placeholderText: '此刻又想到了什么？',
      confirmText: '保存',
      success: ({ confirm, content }) => {
        const text = content?.trim()
        if (!confirm || !text) return
        if (text.length > 1000) {
          wx.showToast({ title: '追加想法最多 1000 字', icon: 'none' })
          return
        }
        this.changeEntry(id, entry => {
          const comments = entry.comments || []
          if (comments.length >= 100) throw new Error('Too many comments')
          const now = new Date()
          let commentId = now.getTime()
          while (comments.some(comment => comment.id === commentId)) commentId += 1
          return { ...entry, comments: [...comments, { id: commentId, text, date: localDateTime(now) }] }
        })
      }
    })
  },
  deleteThought(event) {
    const { id, commentId } = event.currentTarget.dataset
    wx.showModal({
      title: '删除这条追加想法？',
      confirmText: '删除',
      success: ({ confirm }) => {
        if (confirm) this.changeEntry(id, entry => ({
          ...entry, comments: (entry.comments || []).filter(comment => comment.id !== commentId)
        }))
      }
    })
  },
  enableLocation: liveLocation.enableFromUser,
  disableLocation: liveLocation.disable,
  attachLocation() {
    const { livePosition } = this.data
    if (livePosition) this.setData({ location: { ...livePosition } })
  },
  removeDraftLocation() {
    this.setData({ location: null, locationName: '' })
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
    if (this.data.voice || this.data.choosingMedia || this.data.recording || this.attachmentCount() >= maxPhotos) return
    stopVoice.call(this)
    startRecording(this)
  },
  stopVoiceRecording() {
    stopRecording(this)
  },
  attachmentCount() {
    return this.data.photos.length + Number(Boolean(this.data.voice)) + Number(Boolean(this.data.video))
  },
  chooseAudio() {
    if (this.data.voice || this.data.choosingMedia || this.data.recording || this.attachmentCount() >= maxPhotos) return
    this.setData({ choosingMedia: true, message: '' })
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['mp3', 'm4a', 'aac', 'wav', 'ogg'],
      success: ({ tempFiles }) => {
        const [audio] = tempFiles
        const extension = audio?.name?.match(/\.(?:mp3|m4a|aac|wav|ogg)$/i)?.[0]
        if (!extension || !audio.path || audio.size > maxPhotoBytes) {
          this.setData({ message: '请选择不超过 5 MB 的音频文件。' })
          return
        }
        this.setData({ voice: { path: audio.path, extension, temporary: true, voice: true } })
      },
      fail: error => {
        if (!error.errMsg.includes('cancel')) this.setData({ message: '暂时无法选取音频。' })
      },
      complete: () => this.setData({ choosingMedia: false })
    })
  },
  removeDraftVoice() {
    stopVoice.call(this)
    this.setData({ voice: null })
  },
  toggleVoice,
  openComposer() {
    const [recordDate, recordTime] = localDateTime(new Date()).split(' ')
    this.setData({ composerOpen: true, recordDate: this.data.recordDate || recordDate, recordTime: this.data.recordTime || recordTime }, () => wx.pageScrollTo({ selector: '#entry-form', offsetTop: -12 }))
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
  setRecordDate(event) {
    this.setData({ recordDate: event.detail.value })
  },
  setRecordTime(event) {
    this.setData({ recordTime: event.detail.value })
  },
  updatePlaceName(event) {
    this.setData({ locationName: event.detail.value })
  },
  addSuggestedTag(event) {
    const tags = splitTags(this.data.tagInput)
    const tag = event.currentTarget.dataset.tag
    if (!tag || tags.includes(tag)) return
    if (tags.length >= 8) {
      this.setData({ message: '最多添加 8 个标签。' })
      return
    }
    this.setData({ tagInput: [...tags, tag].join('，'), message: '' })
  },
  selectMood(event) {
    const mood = this.data.moods.find(item => item.name === event.currentTarget.dataset.mood)
    if (!mood) return
    this.setData(mood.name === this.data.mood ?
      { mood: '', moodIcon: '', moodColor: '' } : { mood: mood.name, moodIcon: mood.icon, moodColor: mood.color })
  },
  toggleCustomMood() {
    this.setData({ customMoodOpen: !this.data.customMoodOpen })
  },
  updateMoodName(event) {
    this.setData({ moodName: event.detail.value })
  },
  updateMoodSymbol(event) {
    this.setData({ moodSymbolIndex: Number(event.detail.value) })
  },
  updateMoodHex(event) {
    this.setData({ moodHex: event.detail.value })
  },
  applyCustomMood() {
    const name = this.data.moodName.trim()
    const color = this.data.moodHex.trim()
    const icon = moodSymbols[this.data.moodSymbolIndex]
    if (!name || name.length > 20 || !/^#[0-9a-f]{6}$/i.test(color) || !icon) {
      this.setData({ message: '请输入心情名称，并使用 # 开头的六位颜色值。' })
      return
    }
    const mood = { name, icon, color }
    const moods = this.data.moods.filter(item => item.name !== name).concat(mood)
    this.setData({ moods, mood: name, moodIcon: icon, moodColor: color, customMoodOpen: false, moodName: '', message: '' })
  },
  choosePhotos() {
    const remaining = maxPhotos - this.attachmentCount()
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
    if (this.data.choosingMedia || this.data.recording || this.data.video || this.attachmentCount() >= maxPhotos) return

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
    if (this.data.draft.trim() || this.data.mood || this.data.tagInput.trim() || this.data.photos.length || this.data.video || this.data.voice || this.data.location || this.data.locationName.trim()) {
      wx.showToast({ title: '请先保存或清空当前草稿', icon: 'none' })
      return
    }
    const id = event.currentTarget.dataset.id
    const entry = this.data.entries.find(item => item.id === id)
    if (!entry) return

    const [recordDate, recordTime] = entry.date.split(' ')
    const mood = this.data.moods.find(item => item.name === entry.mood)
    this.setData({ composerOpen: true, editingId: id, recordDate, recordTime, draft: entry.text,
      mood: entry.mood || '', moodIcon: entry.moodIcon || mood?.icon || '', moodColor: entry.moodColor || mood?.color || '', tagInput: (entry.tags || []).join('，'), photos: (entry.photos || []).map(path => ({ path, temporary: false })), video: entry.video ? { path: entry.video, temporary: false, video: true } : null, voice: entry.voice ? { path: entry.voice, temporary: false, voice: true } : null, location: entry.location || null, locationName: entry.location?.name || '', message: '' }, () => wx.pageScrollTo({ selector: '#entry-form', offsetTop: -12 }))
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
          this.updateTimeline(entries)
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

    const tags = splitTags(this.data.tagInput)
    if (tags.length > 8 || tags.some(tag => Array.from(tag).length > 20)) {
      this.setData({ message: '最多添加 8 个标签，每个标签最多 20 个字。' })
      return
    }
    const { editingId, mood, moodIcon, moodColor, photos, video, voice, recordDate, recordTime } = this.data
    const name = this.data.locationName.trim()
    const position = Number.isFinite(this.data.location?.latitude) ? this.data.location : null
    const location = position || name ? { ...(position || {}), name } : null
    const date = recordDate && recordTime ? recordDate + ' ' + recordTime : localDateTime(new Date())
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
        entries = [{ id, text, mood, moodIcon, moodColor, tags, photos: savedPhotos, video: savedVideo, voice: savedVoice, location, date }, ...entries]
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
        entries[index] = { ...entries[index], text, mood, moodIcon, moodColor, tags, photos: savedPhotos, video: savedVideo, voice: savedVoice, location, date }
      }
      writeEntries(entries)
    } catch (error) {
      removeAttachments(created)
      this.setData({ message: '保存失败，草稿还在，请稍后重试。' })
      return
    }

    stopVoice.call(this)
    removeAttachments(removedAttachments)
    this.setData({ ...emptyForm, favoritesOnly: false, composerOpen: false, shown: batchSize })
    this.updateTimeline(entries)
    wx.showToast({ title: '已保存到本机', icon: 'success' })
  }
})

