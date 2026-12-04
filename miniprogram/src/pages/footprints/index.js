const { showTheme } = require('../../shared/theme')
const { readEntries } = require('../../shared/entries')

Page({
  data: { theme: 'forest', markers: [], center: null, error: '' },
  onShow() {
    showTheme.call(this)
    try {
      const markers = readEntries().filter(entry => entry.location).map((entry, index) => ({
        id: index + 1,
        latitude: entry.location.latitude,
        longitude: entry.location.longitude,
        title: entry.date.slice(0, 10),
        width: 24,
        height: 30,
        iconPath: '/assets/place-pin.png'
      }))
      this.setData({ markers, center: markers[0] || null, error: '' })
    } catch (error) {
      this.setData({ markers: [], center: null, error: '暂时无法读取地点。' })
    }
  }
})
