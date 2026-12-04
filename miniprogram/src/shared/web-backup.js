const { archiveType, archiveVersion, validateArchive } = require('./backup')
const { localDateTime } = require('./entries')
const { gcm, pbkdf2Async, sha256 } = require('../vendor/backup-crypto')

const maxWebFileBytes = 36 * 1024 * 1024
const mimeTypes = {
  'image/jpeg': ['photo', '.jpg'],
  'image/png': ['photo', '.png'],
  'image/webp': ['photo', '.webp'],
  'image/gif': ['photo', '.gif'],
  'image/heic': ['photo', '.heic'],
  'video/mp4': ['video', '.mp4'],
  'video/quicktime': ['video', '.mov'],
  'video/x-m4v': ['video', '.m4v'],
  'video/webm': ['video', '.webm'],
  'audio/mpeg': ['voice', '.mp3'],
  'audio/mp3': ['voice', '.mp3'],
  'audio/mp4': ['voice', '.m4a'],
  'audio/x-m4a': ['voice', '.m4a'],
  'audio/aac': ['voice', '.aac'],
  'audio/wav': ['voice', '.wav'],
  'audio/x-wav': ['voice', '.wav'],
  'audio/ogg': ['voice', '.ogg']
}

function invalidWeb() {
  throw new Error('网页备份格式不完整或不受支持。')
}

function convertWebPost(post) {
  if (!post || !Number.isSafeInteger(post.id) || !Number.isFinite(post.time) ||
      typeof post.text !== 'string' || !Number.isFinite(new Date(post.time).getTime()) ||
      (post.attachments != null && !Array.isArray(post.attachments))) invalidWeb()
  const entry = {
    id: post.id, date: localDateTime(new Date(post.time)), text: post.text, mood: post.mood || '',
    tags: [...new Set(String(post.tags || '').split(/[\s#，,、]+/).filter(Boolean))],
    moodIcon: post.moodIcon || '', moodColor: post.moodColor || '', pin: Boolean(post.pin), star: Boolean(post.star), photos: []
  }
  const attachments = post.attachments?.length ? post.attachments : post.media ? [{ media: post.media }] : []
  for (const attachment of attachments) {
    const url = attachment?.media
    if (typeof url !== 'string' || !url.startsWith('data:')) invalidWeb()
    const separator = url.indexOf(',')
    if (separator < 0 || separator > 100) invalidWeb()
    const header = url.slice(5, separator)
    const suffix = ';base64'
    if (!header.endsWith(suffix)) invalidWeb()
    const format = mimeTypes[header.slice(0, -suffix.length).split(';')[0].toLowerCase()]
    if (!format) throw new Error('网页备份包含当前小程序无法导入的媒体格式，未恢复任何记录。')
    const [kind, extension] = format
    const media = { extension, data: url.slice(separator + 1) }
    if (kind === 'photo') entry.photos.push(media)
    else if (entry[kind]) throw new Error('网页备份中一条日记包含多个视频或音频，未恢复任何记录。')
    else entry[kind] = media
  }

  if (post.comments != null) {
    if (!Array.isArray(post.comments)) invalidWeb()
    const used = new Set()
    entry.comments = post.comments.map(comment => {
      if (!comment || !Number.isFinite(comment.time) || !Number.isFinite(new Date(comment.time).getTime())) invalidWeb()
      let id = Math.max(1, Math.floor(comment.time))
      while (used.has(id)) id += 1
      used.add(id)
      return { id, date: localDateTime(new Date(comment.time)), text: comment.text }
    })
  }

  if (post.place) {
    const { name, lat, lon, system } = post.place
    const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lon)
    if (name || hasCoordinates) {
      entry.location = { ...(name ? { name } : {}),
        ...(hasCoordinates ? { latitude: lat, longitude: lon, system: system === 'gcj02' ? 'gcj02' : 'wgs84' } : {}) }
    }
  }
  return entry
}

function convertWebArchive(data) {
  const source = Array.isArray(data) ? { posts: data, letters: [] } : data
  if (!source || !Array.isArray(source.posts) || !Array.isArray(source.letters)) invalidWeb()
  const entries = source.posts.map(convertWebPost)
  const letters = source.letters.map(letter => {
    if (!letter) invalidWeb()
    return { id: letter.id, text: letter.text, openingDate: letter.date }
  })
  return validateArchive({ type: archiveType, version: archiveVersion, entries, letters })
}

function readWebEncryptedFile(path) {
  const fs = wx.getFileSystemManager()
  const { size } = fs.statSync(path)
  if (size < 57 || size > maxWebFileBytes) throw new Error('OME 文件大小超出支持范围。')
  const bytes = new Uint8Array(fs.readFileSync(path))
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== 'OMEB2') invalidWeb()
  return bytes
}

function utf8String(bytes) {
  if (typeof TextDecoder === 'function') return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  const chunks = []
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    const characters = []
    for (const byte of bytes.subarray(offset, offset + 8192)) {
      characters.push(byte < 128 && byte !== 37 ? String.fromCharCode(byte) : '%' + byte.toString(16).padStart(2, '0'))
    }
    chunks.push(characters.join(''))
  }
  return decodeURIComponent(chunks.join(''))
}

async function openWebEncryptedBackup(bytes, password) {
  const encoded = encodeURIComponent(password).match(/%[0-9a-f]{2}|./gi) || []
  const passwordBytes = Uint8Array.from(encoded, value => value.length === 3 ?
    parseInt(value.slice(1), 16) : value.charCodeAt(0))
  let key
  try {
    key = await pbkdf2Async(sha256, passwordBytes, bytes.subarray(5, 21), { c: 600000, dkLen: 32 })
    const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const posts = []
    let letters
    let offset = 21
    let index = 0
    let recordCount
    while (offset < bytes.length) {
      if (offset + 20 > bytes.length) invalidWeb()
      const size = header.getUint32(offset)
      const count = header.getUint32(offset + 4)
      if (recordCount === undefined) recordCount = count
      const end = offset + 20 + size
      if (!recordCount || recordCount !== count || index >= count ||
          size <= 16 || end > bytes.length) invalidWeb()
      const nonce = bytes.subarray(offset + 8, offset + 20)
      const aad = Uint8Array.from('OMEB2:' + index + ':' + count, letter => letter.charCodeAt(0))
      let plain
      let record
      try {
        plain = gcm(key, nonce, aad).decrypt(bytes.subarray(offset + 20, end))
        record = JSON.parse(utf8String(plain))
      } catch (error) {
        throw new Error('网页版备份密码不正确，或文件已损坏。')
      } finally {
        plain?.fill(0)
      }
      if (index === 0) letters = record?.letters
      else posts.push(record?.post)
      index += 1
      offset = end
    }
    if (index !== recordCount || !Array.isArray(letters)) invalidWeb()
    return convertWebArchive({ posts, letters })
  } finally {
    key?.fill(0)
    passwordBytes.fill(0)
  }
}

module.exports = { convertWebArchive, readWebEncryptedFile, openWebEncryptedBackup }
