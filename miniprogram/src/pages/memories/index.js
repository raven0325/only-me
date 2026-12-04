const { showTheme } = require('../../shared/theme')
const { readEntries, localDateTime } = require('../../shared/entries')
const { previewPhotos, previewVideo } = require('../../shared/photos')
const { stopVoice, toggleVoice } = require('../../shared/voice')

Page({
  data: {
    theme: 'forest',
    playingVoice: '',
    anniversaries: [],
    memory: [], hasAnniversaries: false, hasMemory: false,
    canShuffle: false,
    error: ''
  },
  previewPhotos,
  previewVideo,
  toggleVoice,
  onHide: stopVoice,
  onUnload: stopVoice,
  onShow() {
    showTheme.call(this)
    const today = localDateTime(new Date()).slice(0, 10)
    try {
      this.pastEntries = readEntries().filter(entry => entry.date.slice(0, 10) < today)
      const anniversaries = this.pastEntries.filter(entry => entry.date.slice(5, 10) === today.slice(5))
      const current = this.pastEntries.find(entry => entry.id === this.data.memory[0]?.id)
      const first = current || this.pastEntries[0]
      this.setData({
        anniversaries, hasAnniversaries: Boolean(anniversaries.length),
        memory: first ? [first] : [], hasMemory: Boolean(first),
        canShuffle: this.pastEntries.length > 1,
        error: ''
      })
    } catch (error) {
      this.pastEntries = []
      this.setData({ anniversaries: [], memory: [], hasAnniversaries: false, hasMemory: false, canShuffle: false, error: '暂时无法读取本机日记。' })
    }
  },
  shuffleMemory() {
    const currentId = this.data.memory[0]?.id
    const alternatives = this.pastEntries.filter(entry => entry.id !== currentId)
    if (!alternatives.length) return
    const next = alternatives[Math.floor(Math.random() * alternatives.length)]
    stopVoice.call(this)
    this.setData({ memory: [next] })
  }
})
