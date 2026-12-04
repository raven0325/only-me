const { showTheme, selectTheme, themes } = require('../../shared/theme')
const { readEntries } = require('../../shared/entries')

Page({
  data: { theme: 'forest', themes, entryCount: null, dayCount: null },
  onShow() {
    showTheme.call(this)
    try {
      const entries = readEntries()
      this.setData({ entryCount: entries.length, dayCount: new Set(entries.map(entry => entry.date.slice(0, 10))).size })
    } catch (error) {
      this.setData({ entryCount: null, dayCount: null })
    }
  },
  selectTheme
})
