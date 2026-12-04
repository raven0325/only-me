const { showTheme } = require('../../shared/theme')
const { makeArchive, openArchive, mergeArchive, maxArchiveBytes } = require('../../shared/backup')

function isCancel(error) {
  return typeof error?.errMsg === 'string' && error.errMsg.includes('cancel')
}

function messageFor(error, fallback) {
  return typeof error?.message === 'string' && /[\u4e00-\u9fff]/.test(error.message) ? error.message : fallback
}

Page({
  data: { theme: 'forest', busy: false, message: '' },
  onShow: showTheme,
  exportBackup() {
    if (this.data.busy) return
    wx.showModal({
      title: '导出私人备份？',
      content: '备份未加密，包含日记、媒体、地点和未来信。请只保存给自己。',
      confirmText: '继续导出',
      success: ({ confirm }) => { if (confirm && !this.data.busy) this.shareBackup() }
    })
  },
  shareBackup() {
    if (typeof wx.shareFileMessage !== 'function') {
      this.setData({ message: '当前微信版本不支持文件分享。' })
      return
    }
    this.setData({ busy: true, message: '' })
    const fs = wx.getFileSystemManager()
    const fileName = 'xiaoqi-backup-' + Date.now() + '.json'
    const filePath = wx.env.USER_DATA_PATH + '/' + fileName
    const finish = message => {
      try {
        fs.unlinkSync(filePath)
      } catch (error) {
        // The file may not exist if serialization failed.
      }
      this.setData({ busy: false, message })
    }
    try {
      fs.writeFileSync(filePath, makeArchive(), 'utf8')
      if (fs.statSync(filePath).size > maxArchiveBytes) throw new Error('备份文件超过 36 MB。')
      wx.shareFileMessage({
        filePath,
        fileName,
        success: () => finish('已导出备份。请妥善保管文件。'),
        fail: error => finish(isCancel(error) ? '' : '文件分享未完成，请重试。')
      })
    } catch (error) {
      finish(messageFor(error, '未能生成完整备份，请检查本机剩余空间。'))
    }
  },
  importBackup() {
    if (this.data.busy) return
    this.setData({ busy: true, message: '' })
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['json'],
      success: ({ tempFiles }) => {
        let archive
        try {
          archive = openArchive(tempFiles[0].path)
        } catch (error) {
          this.setData({ busy: false, message: messageFor(error, '无法读取所选备份文件。') })
          return
        }
        wx.showModal({
          title: '恢复这份备份？',
          content: '文件包含 ' + archive.entries.length + ' 条日记和 ' + archive.letters.length + ' 封未来信。已有记录会保留。',
          confirmText: '合并恢复',
          success: ({ confirm }) => { if (confirm) this.restoreBackup(archive) },
          complete: () => this.setData({ busy: false })
        })
      },
      fail: error => this.setData({ busy: false, message: isCancel(error) ? '' : '无法选择文件，请重试。' })
    })
  },
  restoreBackup(archive) {
    try {
      const result = mergeArchive(archive)
      const summary = '恢复日记 ' + result.entries + ' 条、未来信 ' + result.letters + ' 封；跳过已有或重复记录 ' + result.skipped + ' 条。'
      this.setData({ message: result.letterError ? summary + ' 部分未来信未恢复，可以再次导入同一文件。' : summary })
    } catch (error) {
      this.setData({ message: messageFor(error, '无法恢复备份，请确认本机空间后重试。') })
    }
  }
})
