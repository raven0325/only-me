const storageKey = 'only-me-mp:entries'

function readEntries() {
  const value = wx.getStorageSync(storageKey)
  if (value === '') return []
  if (!Array.isArray(value)) throw new Error('Invalid entries storage')
  return value
}

function localDateTime(date) {
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function writeEntries(entries) {
  wx.setStorageSync(storageKey, entries)
}

module.exports = { readEntries, writeEntries, localDateTime }
