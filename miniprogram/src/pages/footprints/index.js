const { showTheme } = require('../../shared/theme')
const { readEntries } = require('../../shared/entries')

Page({
  data: { theme: 'forest', markers: [], center: null, extraPlaces: [], error: '' },
  onShow() {
    showTheme.call(this)
    try {
      const places = readEntries().filter(entry => entry.location)
      const isMapPoint = entry => entry.location.system !== 'wgs84' &&
        Number.isFinite(entry.location.latitude) && Number.isFinite(entry.location.longitude)
      const extraPlaces = places.filter(entry => !isMapPoint(entry)).map(entry => ({
        id: entry.id, date: entry.date, name: entry.location.name || '网页 GPS 地点',
        coordinates: Number.isFinite(entry.location.latitude) ?
          entry.location.latitude.toFixed(4) + ', ' + entry.location.longitude.toFixed(4) : ''
      }))
      const markers = places.filter(isMapPoint).map((entry, index) => ({
        id: index + 1,
        latitude: entry.location.latitude,
        longitude: entry.location.longitude,
        title: entry.location.name || entry.date.slice(0, 10),
        width: 24,
        height: 30,
        iconPath: '/assets/place-pin.png'
      }))
      this.setData({ markers, center: markers[0] || null, extraPlaces, error: '' })
    } catch (error) {
      this.setData({ markers: [], center: null, extraPlaces: [], error: '暂时无法读取地点。' })
    }
  }
})
