const { showTheme } = require('../../shared/theme')
const { readEntries, localDateTime } = require('../../shared/entries')
const { previewPhotos, previewVideo } = require('../../shared/photos')
const { stopVoice, toggleVoice } = require('../../shared/voice')

const { openPoster, openTagSearch, rankedEntries, tagCounts } = require('../../shared/diary')

Page({
  openPoster,
  openTagSearch,
  data: {
    theme: 'forest',
    playingVoice: '',
    anniversaries: [],
    memory: [], hasAnniversaries: false, hasMemory: false,
    canShuffle: false,
    recent: [], recentCount: 0, recentShown: 20, lifeTags: [], years: [], yearIndex: 0,
    annual: null, showAnnual: false, error: ''
  },
  previewPhotos,
  previewVideo,
  toggleVoice,
  onHide: stopVoice,
  onUnload: stopVoice,
  onShow() {
    showTheme.call(this)
    const now = new Date()
    const today = localDateTime(now).slice(0, 10)
    const oldest = new Date(now)
    oldest.setDate(oldest.getDate() - 29)
    const recentStart = localDateTime(oldest).slice(0, 10)
    try {
      this.records = readEntries()
      this.pastEntries = rankedEntries(this.records.filter(entry => entry.date.slice(0, 10) < today))
      this.recentEntries = rankedEntries(this.records.filter(entry => {
        const date = entry.date.slice(0, 10)
        return date >= recentStart && date <= today
      }))
      const years = [...new Set([today.slice(0, 4), ...this.records.map(entry => entry.date.slice(0, 4))])].sort().reverse()
      const previousYear = this.data.years[this.data.yearIndex]
      const yearIndex = Math.max(0, years.indexOf(previousYear))
      const anniversaries = this.pastEntries.filter(entry => entry.date.slice(5, 10) === today.slice(5))
      const current = this.pastEntries.find(entry => entry.id === this.data.memory[0]?.id)
      const first = current || this.pastEntries[0]
      this.setData({
        anniversaries, hasAnniversaries: Boolean(anniversaries.length),
        memory: first ? [first] : [], hasMemory: Boolean(first),
        canShuffle: this.pastEntries.length > 1,
        recent: this.recentEntries.slice(0, this.data.recentShown), recentCount: this.recentEntries.length,
        lifeTags: tagCounts(this.records).map(([tag, count]) => ({ tag, count })),
        years, yearIndex, error: ''
      })
      this.updateAnnual(yearIndex)
    } catch (error) {
      this.pastEntries = []
      this.recentEntries = []
      this.records = []
      this.setData({ anniversaries: [], memory: [], hasAnniversaries: false, hasMemory: false, canShuffle: false, recent: [], recentCount: 0, lifeTags: [], annual: null, error: '暂时无法读取本机日记。' })
    }
  },
  toggleAnnual() {
    this.setData({ showAnnual: !this.data.showAnnual })
  },
  changeYear(event) {
    this.updateAnnual(Number(event.detail.value))
  },
  updateAnnual(yearIndex) {
    const year = this.data.years[yearIndex]
    if (!year) return
    const records = this.records.filter(entry => entry.date.slice(0, 4) === year)
    const counts = Array(12).fill(0)
    for (const entry of records) counts[Number(entry.date.slice(5, 7)) - 1] += 1
    const months = counts.map((count, index) => ({
      month: index + 1, count, percent: Math.round(count / (records.length || 1) * 100)
    }))
    const annual = { months, entries: records.length, days: new Set(records.map(entry => entry.date.slice(0, 10))).size }
    this.setData({ yearIndex, annual })
  },
  showMoreRecent() {
    const recentShown = this.data.recentShown + 20
    this.setData({ recentShown, recent: this.recentEntries.slice(0, recentShown) })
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
