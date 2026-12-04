const { xchacha20poly1305, pbkdf2Async, sha256 } = require('../vendor/backup-crypto')

const encryptedType = 'only-me-mini-encrypted-backup'
const version = 1
const rounds = 600000
const maxPlainBytes = 36 * 1024 * 1024
const maxEncryptedBytes = Math.ceil((maxPlainBytes + 16) / 3) * 4 + 1024

function passwordBytes(password) {
  const uri = encodeURIComponent(password)
  const parts = uri.match(/%[0-9a-f]{2}|./gi) || []
  return Uint8Array.from(parts, part => part.length === 3 ? parseInt(part.slice(1), 16) : part.charCodeAt(0))
}

function associatedData(type) { return passwordBytes(type + '/v1') }

function deriveKey(password, salt) {
  const bytes = passwordBytes(password)
  return pbkdf2Async(sha256, bytes, salt, { c: rounds, dkLen: 32 }).finally(() => bytes.fill(0))
}

function secureRandom(length) {
  return new Promise((resolve, reject) => {
    if (typeof wx.getRandomValues !== 'function') {
      reject(new Error('当前微信版本不支持安全随机数，无法加密备份。'))
      return
    }
    wx.getRandomValues({
      length,
      success({ randomValues }) {
        if (!randomValues || randomValues.byteLength !== length) {
          reject(new Error('未能生成安全随机数，请重试。'))
          return
        }
        resolve(new Uint8Array(randomValues))
      },
      fail: () => reject(new Error('未能生成安全随机数，请重试。'))
    })
  })
}

function toBase64(bytes) {
  const buffer = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ?
    bytes.buffer : bytes.slice().buffer
  return wx.arrayBufferToBase64(buffer)
}

function fromBase64(value, lengthLimit) {
  if (typeof value !== 'string' || !value.length || value.length > lengthLimit ||
      value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new Error('加密备份格式不正确。')
  }
  return new Uint8Array(wx.base64ToArrayBuffer(value))
}

function asciiFromJson(json) {
  const text = json.replace(/[^\x00-\x7f]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'))
  if (text.length > maxPlainBytes) throw new Error('备份内容超过加密文件大小限制。')
  const bytes = new Uint8Array(text.length)
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index)
  return bytes
}

function stringFromAscii(bytes) {
  const parts = []
  for (let index = 0; index < bytes.length; index += 8192) {
    parts.push(String.fromCharCode(...bytes.subarray(index, index + 8192)))
  }
  return parts.join('')
}

async function encryptArchive(json, password, type = encryptedType) {
  const plain = asciiFromJson(json)
  let key
  try {
    const random = await secureRandom(40)
    const salt = random.subarray(0, 16)
    const nonce = random.subarray(16)
    key = await deriveKey(password, salt)
    const ciphertext = xchacha20poly1305(key, nonce, associatedData(type)).encrypt(plain)
    return JSON.stringify({
      type, version, salt: toBase64(salt), nonce: toBase64(nonce), ciphertext: toBase64(ciphertext)
    })
  } finally {
    key?.fill(0)
    plain.fill(0)
  }
}

async function decryptArchive(envelope, password, type = encryptedType) {
  if (envelope?.type !== type || envelope.version !== version) throw new Error('不支持这个加密备份版本。')
  const salt = fromBase64(envelope.salt, 24)
  const nonce = fromBase64(envelope.nonce, 32)
  const ciphertext = fromBase64(envelope.ciphertext, maxEncryptedBytes)
  if (salt.length !== 16 || nonce.length !== 24 || ciphertext.length <= 16 || ciphertext.length > maxPlainBytes + 16) {
    throw new Error('加密备份格式不正确。')
  }
  const key = await deriveKey(password, salt)
  let plain
  try {
    plain = xchacha20poly1305(key, nonce, associatedData(type)).decrypt(ciphertext)
    return JSON.parse(stringFromAscii(plain))
  } catch (error) {
    throw new Error('密码不正确，或备份文件已损坏。')
  } finally {
    key.fill(0)
    plain?.fill(0)
  }
}

module.exports = { encryptedType, maxEncryptedBytes, encryptArchive, decryptArchive }
