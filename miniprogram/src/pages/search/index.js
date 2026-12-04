const { showTheme } = require('../../shared/theme')
const { readEntries } = require('../../shared/entries')

const { previewPhotos, previewVideo } = require('../../shared/photos')

const { stopVoice, toggleVoice } = require('../../shared/voice')

Page({
  onHide: stopVoice,
  onUnload: stopVoice,
  toggleVoice,
  previewPhotos,
  previewVideo,
  data: {
    theme: 'forest', playingVoice: '', query: '', tag: '', tagOptions: [], tagIndex: 0,
    showEmpty: false, entries: [], error: ''
  },
  onShow() {
    showTheme.call(this)
    this.search(this.data.query, this.data.tag)
  },
  updateQuery(event) {
    this.search(event.detail.value, this.data.tag)
  },
  selectTag(event) {
    const index = Number(event.detail.value)
    this.search(this.data.query, index ? this.data.tagOptions[index] : '')
  },
  clearFilters() {
    this.search('', '')
  },
  search(query, selectedTag) {
    const term = query.trim().toLowerCase()
    try {
      const records = readEntries()
      const tags = [...new Set(records.flatMap(entry => entry.tags || []))]
      const tag = tags.includes(selectedTag) ? selectedTag : ''
      const entries = term || tag ? records.filter(entry =>
        (!tag || (entry.tags || []).includes(tag)) &&
        (!term || entry.text.toLowerCase().includes(term) || (entry.mood || '').includes(term))
      ) : []
      this.setData({
        query, tag, tagOptions: ['全部标签', ...tags],
        tagIndex: tag ? tags.indexOf(tag) + 1 : 0,
        entries, showEmpty: Boolean((term || tag) && !entries.length), error: ''
      })
    } catch (error) {
      this.setData({ query, tag: '', tagOptions: [], tagIndex: 0, entries: [], error: '暂时无法读取本机记录。' })
    }
  }
})
