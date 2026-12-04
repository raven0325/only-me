const { showTheme } = require('../../shared/theme')
const { readEntries, localDateTime } = require('../../shared/entries')

const { previewPhotos, previewVideo } = require('../../shared/photos')

const { stopVoice, toggleVoice } = require('../../shared/voice')

Page({
  onHide: stopVoice,
  onUnload: stopVoice,
  toggleVoice,
  previewPhotos,
  previewVideo,
  data: { theme: 'forest', playingVoice: '', date: '', today: '', entries: [], error: '' },
  onShow() {
    showTheme.call(this)
    const today = localDateTime(new Date()).slice(0, 10)
    this.setData({ today })
    this.showDate(this.data.date || today)
  },
  selectDate(event) {
    this.showDate(event.detail.value)
  },
  showDate(date) {
    try {
      const entries = readEntries().filter(entry => entry.date.slice(0, 10) === date)
      this.setData({ date, entries, error: '' })
    } catch (error) {
      this.setData({ date, entries: [], error: '暂时无法读取本机记录。' })
    }
  }
})
