const { showTheme, selectTheme, themes } = require('../../shared/theme')
const { readEntries, localDateTime } = require('../../shared/entries')

Page({
  toggleStorage() {
    if (this.data.showStorage) {
      this.setData({ showStorage: false })
      return
    }
    try {
      const fs = wx.getFileSystemManager()
      const sizes = { photos: 0, video: 0, voice: 0 }
      const seen = new Set()
      let missing = 0
      function count(path, field) {
        if (!path || seen.has(path)) return
        seen.add(path)
        try {
          sizes[field] += fs.statSync(path).size
        } catch (error) {
          missing += 1
        }
      }
      for (const entry of readEntries()) {
        for (const path of entry.photos || []) count(path, 'photos')
        count(entry.video, 'video')
        count(entry.voice, 'voice')
      }
      const fields = [['照片', sizes.photos], ['视频', sizes.video], ['音频', sizes.voice],
        ['合计', sizes.photos + sizes.video + sizes.voice]]
      const storageRows = fields.map(([name, size]) => ({ name, value: (size / 1048576).toFixed(2) + ' MB' }))
      this.setData({ showStorage: true, storageRows, storageNote: missing ? '有 ' + missing + ' 个附件暂时无法读取。' : '' })
    } catch (error) {
      this.setData({ showStorage: true, storageRows: [], storageNote: '暂时无法统计本机存储。' })
    }
  },
  data: { showStorage: false, storageRows: [], storageNote: '', theme: 'forest', themes, entryCount: null, dayCount: null, monthlyMoods: [] },
  onShow() {
    showTheme.call(this)
    try {
      const entries = readEntries()
      const month = localDateTime(new Date()).slice(0, 7)
      const monthEntries = entries.filter(entry => entry.date.slice(0, 7) === month)
      const counts = new Map()
      for (const entry of monthEntries) if (entry.mood) counts.set(entry.mood, (counts.get(entry.mood) || 0) + 1)
      const monthlyMoods = [...counts].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({
        name, count, percent: Math.round(count / monthEntries.length * 100)
      }))
      this.setData({ monthlyMoods, entryCount: entries.length, dayCount: new Set(entries.map(entry => entry.date.slice(0, 10))).size })
    } catch (error) {
      this.setData({ entryCount: null, dayCount: null, monthlyMoods: [] })
    }
  },
  selectTheme
})
