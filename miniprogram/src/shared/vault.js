const { encryptArchive, decryptArchive } = require('./encrypted-backup')

const storageKey = 'only-me-mp:vault'
const vaultType = 'only-me-mini-encrypted-vault'
const maxVaultBytes = 800 * 1024
const maxNotes = 60
const maxCharacters = 85000

function readVault() {
  const value = wx.getStorageSync(storageKey)
  if (typeof value !== 'string') throw new Error('本机保险库文件格式不正确。')
  return value
}

function writeVault(value, expected) {
  if (readVault() !== expected) throw new Error('保险库已变更，请锁定并重新打开。')
  wx.setStorageSync(storageKey, value)
}

function validateNotes(notes) {
  if (!Array.isArray(notes) || notes.length > maxNotes) throw new Error('保险库最多可存 60 条笔记。')
  const seen = new Set()
  let size = 0
  const valid = notes.map(note => {
    if (!note || !Number.isSafeInteger(note.id) || note.id <= 0 || seen.has(note.id) ||
        typeof note.text !== 'string' || !note.text.trim() || note.text.length > 2000 ||
        typeof note.date !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(note.date)) {
      throw new Error('保险库笔记格式不正确。')
    }
    seen.add(note.id)
    size += note.text.length
    const { id, text, date } = note
    return { id, text, date }
  })
  if (size > maxCharacters) throw new Error('保险库文字已达容量上限。')
  return valid
}

async function sealVault(notes, password) {
  const value = await encryptArchive(JSON.stringify({ notes: validateNotes(notes) }), password, vaultType)
  if (value.length > maxVaultBytes) throw new Error('保险库文件已达容量上限。')
  return value
}

async function openVault(value, password) {
  const document = inspectVaultFile(value)
  const result = await decryptArchive(document, password, vaultType)
  return validateNotes(result?.notes)
}

function inspectVaultFile(value) {
  if (typeof value !== 'string' || !value.length || value.length > maxVaultBytes) {
    throw new Error('保险库文件过大或格式不正确。')
  }
  let document
  try {
    document = JSON.parse(value)
  } catch (error) {
    throw new Error('无法读取保险库文件。')
  }
  if (document?.type !== vaultType || document.version !== 1) {
    throw new Error('请选择小栖手记的保险库文件。')
  }
  return document
}

module.exports = { readVault, writeVault, sealVault, openVault, inspectVaultFile, maxVaultBytes }
