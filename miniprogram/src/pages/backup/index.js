const { showTheme } = require('../../shared/theme')
const { makeArchive, readBackupDocument, validateArchive, mergeArchive } = require('../../shared/backup')
const { encryptedType, maxEncryptedBytes, encryptArchive, decryptArchive } = require('../../shared/encrypted-backup')

const { convertWebArchive, readWebEncryptedFile, openWebEncryptedBackup } = require('../../shared/web-backup')

function isCancel(error) {
  return typeof error?.errMsg === 'string' && error.errMsg.includes('cancel')
}

function messageFor(error, fallback) {
  return typeof error?.message === 'string' && /[\u4e00-\u9fff]/.test(error.message) ? error.message : fallback
}

Page({
  data: {
    theme: 'forest', busy: false, message: '', password: '', passwordAgain: '',
    selectedEncrypted: false, importPassword: ''
  },
  onShow: showTheme,
  onUnload() {
    this.closed = true
    this.encryptedSelection = null
  },
  updatePassword(event) {
    this.setData({ password: event.detail.value, message: '' })
  },
  updatePasswordAgain(event) {
    this.setData({ passwordAgain: event.detail.value, message: '' })
  },
  updateImportPassword(event) {
    this.setData({ importPassword: event.detail.value, message: '' })
  },
  exportBackup() {
    if (this.data.busy) return
    const { password, passwordAgain } = this.data
    if (Array.from(password).length < 8 || password !== passwordAgain) {
      this.setData({ message: '请设置至少 8 个字符的密码，两次输入须一致。' })
      return
    }
    wx.showModal({
      title: '导出加密备份？',
      content: '请记住备份密码。忘记密码就无法恢复这份备份。',
      confirmText: '继续导出',
      success: ({ confirm }) => { if (confirm && !this.data.busy) this.shareBackup(password) }
    })
  },
  async shareBackup(password) {
    if (typeof wx.shareFileMessage !== 'function') {
      this.setData({ message: '当前微信版本不支持文件分享。' })
      return
    }
    this.setData({ busy: true, message: '正在加密备份…', password: '', passwordAgain: '' })
    const fs = wx.getFileSystemManager()
    const fileName = 'xiaoqi-encrypted-' + Date.now() + '.json'
    const filePath = wx.env.USER_DATA_PATH + '/' + fileName
    const finish = message => {
      try {
        fs.unlinkSync(filePath)
      } catch (error) {
        // Serialization may fail before a file is written.
      }
      if (!this.closed) this.setData({ busy: false, message })
    }
    try {
      const encrypted = await encryptArchive(makeArchive(), password)
      if (this.closed) return
      fs.writeFileSync(filePath, encrypted, 'utf8')
      wx.shareFileMessage({
        filePath,
        fileName,
        success: () => finish('已导出加密备份。请单独保管密码。'),
        fail: error => finish(isCancel(error) ? '' : '文件分享未完成，请重试。')
      })
    } catch (error) {
      finish(messageFor(error, '未能生成完整备份，请检查本机剩余空间。'))
    }
  },
  importBackup() {
    if (this.data.busy) return
    this.encryptedSelection = null
    this.setData({ busy: true, message: '', selectedEncrypted: false, importPassword: '' })
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['json', 'ome'],
      success: ({ tempFiles }) => {
        try {
          const { path, name = '' } = tempFiles[0]
          if (/\.ome$/i.test(name || path)) {
            this.encryptedSelection = { web: true, value: readWebEncryptedFile(path) }
            this.setData({ busy: false, selectedEncrypted: true })
            return
          }
          const file = readBackupDocument(path, maxEncryptedBytes)
          if (file?.type === encryptedType) {
            this.encryptedSelection = { web: false, value: file }
            this.setData({ busy: false, selectedEncrypted: true })
            return
          }
          const web = Array.isArray(file) || Array.isArray(file?.posts)
          const archive = web ? convertWebArchive(file) : validateArchive(file)
          this.confirmRestore(archive, web)
        } catch (error) {
          this.setData({ busy: false, message: messageFor(error, '无法读取所选备份文件。') })
        }
      },
      fail: error => this.setData({ busy: false, message: isCancel(error) ? '' : '无法选择文件，请重试。' })
    })
  },
  cancelEncryptedRestore() {
    this.encryptedSelection = null
    this.setData({ selectedEncrypted: false, importPassword: '', message: '' })
  },
  async unlockBackup() {
    if (!this.encryptedSelection || !this.data.importPassword || this.data.busy) return
    const password = this.data.importPassword
    this.setData({ busy: true, importPassword: '', message: '正在解密备份…' })
    try {
      const { web, value } = this.encryptedSelection
      const archive = web ? await openWebEncryptedBackup(value, password) :
        validateArchive(await decryptArchive(value, password))
      if (this.closed) return
      this.encryptedSelection = null
      this.setData({ selectedEncrypted: false, message: '' })
      this.confirmRestore(archive, web)
    } catch (error) {
      if (!this.closed) this.setData({ busy: false, message: messageFor(error, '无法解密备份。') })
    }
  },
  confirmRestore(archive, web = false) {
    wx.showModal({
      title: web ? '迁移网页版备份？' : '恢复这份备份？',
      content: '文件包含 ' + archive.entries.length + ' 条日记和 ' + archive.letters.length + ' 封未来信、' + archive.revisits.length + ' 次回访。已有记录会保留。',
      confirmText: '合并恢复',
      success: ({ confirm }) => { if (confirm) this.restoreBackup(archive) },
      complete: () => this.setData({ busy: false })
    })
  },
  restoreBackup(archive) {
    try {
      const result = mergeArchive(archive)
      const summary = '恢复日记 ' + result.entries + ' 条、未来信 ' + result.letters +
        ' 封、回访 ' + result.revisits + ' 次；跳过已有或重复记录 ' + result.skipped + ' 条。'
      const incomplete = result.letterError || result.revisitError
      this.setData({ message: incomplete ? summary + ' 部分记录未恢复，可再次导入同一文件。' : summary })
    } catch (error) {
      this.setData({ message: messageFor(error, '无法恢复备份，请确认本机空间后重试。') })
    }
  }
})
