const storageKey = 'only-me-mp:entries'
const letterStorageKey = 'only-me-mp:letters'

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

function readLetters() {
  const saved = wx.getStorageSync(letterStorageKey)
  if (saved === '') return []
  if (!Array.isArray(saved)) throw new Error('Invalid letter storage')
  return saved
}

function writeLetters(letters) {
  wx.setStorageSync(letterStorageKey, letters)
}

module.exports = { readEntries, writeEntries, readLetters, writeLetters, localDateTime }
