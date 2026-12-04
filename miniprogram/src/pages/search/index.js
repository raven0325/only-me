const { showTheme } = require('../../shared/theme')
const { readEntries } = require('../../shared/entries')

Page({
  data: { theme: 'forest', query: '', showEmpty: false, entries: [], error: '' },
  onShow() {
    showTheme.call(this)
    this.search(this.data.query)
  },
  updateQuery(event) {
    this.search(event.detail.value)
  },
  clearQuery() {
    this.search('')
  },
  search(query) {
    const term = query.trim().toLowerCase()
    try {
      const entries = term ? readEntries().filter(entry =>
        entry.text.toLowerCase().includes(term) || (entry.mood || '').includes(term)
      ) : []
      this.setData({ query, entries, showEmpty: Boolean(term && !entries.length), error: '' })
    } catch (error) {
      this.setData({ query, entries: [], error: '暂时无法读取本机记录。' })
    }
  }
})
