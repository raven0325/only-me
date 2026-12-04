const { showTheme } = require('../../shared/theme')
const { readEntries } = require('../../shared/entries')
const { previewPhotos, previewVideo } = require('../../shared/photos')
const { stopVoice, toggleVoice } = require('../../shared/voice')
const { openPoster, rankedEntries, takeTagSearch } = require('../../shared/diary')

const batchSize = 20
const lower = value => String(value || '').toLocaleLowerCase()

Page({
  openPoster,
  data: {
    theme: 'forest', playingVoice: '', query: '', tag: '', tagOptions: [], tagIndex: 0,
    count: 0, shown: batchSize, hasMore: false, showEmpty: false, entries: [], error: ''
  },
  onHide: stopVoice,
  onUnload: stopVoice,
  toggleVoice,
  previewPhotos,
  previewVideo,
  onShow() {
    showTheme.call(this)
    const tag = takeTagSearch()
    if (tag) this.applyFilters('#' + tag, '')
    else this.search(this.data.query, this.data.tag)
  },
  applyFilters(query, tag) {
    this.setData({ shown: batchSize })
    this.search(query, tag)
  },
  updateQuery(event) {
    this.applyFilters(event.detail.value, this.data.tag)
  },
  openTagSearch(event) {
    this.applyFilters('#' + event.currentTarget.dataset.tag, '')
  },
  selectTag(event) {
    const index = Number(event.detail.value)
    this.applyFilters(this.data.query, index ? this.data.tagOptions[index] : '')
  },
  clearFilters() {
    this.applyFilters('', '')
  },
  showMore() {
    this.setData({ shown: this.data.shown + batchSize })
    this.search(this.data.query, this.data.tag)
  },
  search(query, selectedTag) {
    const term = lower(query.trim())
    const exactTag = term.startsWith('#') ? term.slice(1).trim() : ''
    try {
      const records = readEntries()
      const tags = [...new Set(records.flatMap(entry => entry.tags || []))]
      const tag = tags.includes(selectedTag) ? selectedTag : ''
      const matches = rankedEntries(records.filter(entry => {
        const entryTags = entry.tags || []
        if (tag && !entryTags.includes(tag)) return false
        if (exactTag) return entryTags.some(value => lower(value) === exactTag)
        return lower([entry.text, entry.mood, entryTags.join(' '), entry.location?.name].join(' ')).includes(term)
      }))
      this.setData({
        query, tag, tagOptions: ['全部标签', ...tags], tagIndex: tag ? tags.indexOf(tag) + 1 : 0,
        count: matches.length, entries: matches.slice(0, this.data.shown),
        hasMore: matches.length > this.data.shown, showEmpty: !matches.length, error: ''
      })
    } catch (error) {
      this.setData({ query, tag: '', tagOptions: [], tagIndex: 0, count: 0, entries: [], hasMore: false, error: '暂时无法读取本机记录。' })
    }
  }
})
