const { showTheme } = require('../../shared/theme')
const { readEntries, localDateTime } = require('../../shared/entries')
const { previewPhotos, previewVideo } = require('../../shared/photos')
const { stopVoice, toggleVoice } = require('../../shared/voice')

const week = ['一', '二', '三', '四', '五', '六', '日']

function calendarDays(date, today, records, lastDate = today) {
  const [year, month] = date.split('-').map(Number)
  const leading = (new Date(year, month - 1, 1).getDay() + 6) % 7
  const count = new Date(year, month, 0).getDate()
  const length = Math.ceil((leading + count) / 7) * 7
  const colors = new Map(moodCatalog(records).map(mood => [mood.name, mood.color]))
  const dates = new Map()
  for (const entry of records) {
    const key = entry.date.slice(0, 10)
    if (!dates.has(key)) dates.set(key, new Set())
    dates.get(key).add(entry.moodColor || colors.get(entry.mood) || '')
  }
  return Array.from({ length }, (_, index) => {
    const day = index - leading + 1
    if (day < 1 || day > count) return { key: 'blank-' + index }
    const key = date.slice(0, 7) + '-' + String(day).padStart(2, '0')
    return { key, day, today: key === today, selected: key === date, marked: dates.has(key), dots: [...(dates.get(key) || [])].slice(0, 3), disabled: key > lastDate }
  })
}

const { openPoster, openTagSearch, moodCatalog, rankedEntries } = require('../../shared/diary')

Page({
  openPoster,
  openTagSearch,
  onHide: stopVoice,
  onUnload: stopVoice,
  toggleVoice,
  previewPhotos,
  previewVideo,
  data: {
    theme: 'forest', week, days: [], monthLabel: '', canGoForward: false,
    playingVoice: '', date: '', today: '', lastDate: '', entries: [], hasEntries: false, error: ''
  },
  onShow() {
    showTheme.call(this)
    const today = localDateTime(new Date()).slice(0, 10)
    this.setData({ today })
    this.showDate(this.data.date || today)
  },
  selectDate(event) {
    this.showDate(event.detail.value)
  },
  selectDay(event) {
    this.showDate(event.currentTarget.dataset.date)
  },
  changeMonth(event) {
    const [year, month] = this.data.date.split('-').map(Number)
    const target = new Date(year, month - 1 + Number(event.currentTarget.dataset.offset), 1)
    const date = localDateTime(target).slice(0, 10)
    if (date <= this.data.lastDate) this.showDate(date)
  },
  showDate(date) {
    const today = this.data.today
    const [year, month] = date.split('-').map(Number)
    const monthLabel = year + ' 年 ' + month + ' 月'

    try {
      const records = readEntries()
      const lastDate = records.reduce((latest, entry) => {
        const key = entry.date.slice(0, 10)
        return key > latest ? key : latest
      }, today)
      const canGoForward = date.slice(0, 7) < lastDate.slice(0, 7)
      const entries = rankedEntries(records.filter(entry => entry.date.slice(0, 10) === date))
      this.setData({ date, monthLabel, canGoForward, lastDate, days: calendarDays(date, today, records, lastDate), entries, hasEntries: Boolean(entries.length), error: '' })
    } catch (error) {
      this.setData({ date, monthLabel, canGoForward: date.slice(0, 7) < today.slice(0, 7), lastDate: today, days: calendarDays(date, today, []), entries: [], hasEntries: false, error: '暂时无法读取本机记录。' })
    }
  }
})
