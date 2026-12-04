const { showTheme } = require('../../shared/theme')
const { localDateTime } = require('../../shared/entries')
const { readVault, writeVault, sealVault, openVault, inspectVaultFile, maxVaultBytes } = require('../../shared/vault')

const lockedState = {
  unlocked: false, working: false, password: '', passwordAgain: '',
  notes: [], draft: '', editingId: null, importing: false, message: ''
}

function reason(error, fallback) {
  return typeof error?.message === 'string' && /[\u4e00-\u9fff]/.test(error.message) ? error.message : fallback
}

Page({
  data: { theme: 'forest', exists: false, ...lockedState },
  onShow() {
    showTheme.call(this)
    try {
      this.snapshot = readVault()
      this.setData({ exists: Boolean(this.snapshot) })
    } catch (error) {
      this.setData({ exists: true, message: reason(error, '暂时无法读取保险库。') })
    }
  },
  onHide() {
    if (!this.pickingFile) this.lockVault()
  },
  onUnload() {
    this.operation = null
    this.vaultPassword = null
    this.importSource = null
  },
  lockVault() {
    this.operation = null
    this.vaultPassword = null
    this.importSource = null
    this.setData(lockedState)
  },
  updatePassword(event) {
    this.setData({ password: event.detail.value, message: '' })
  },
  updatePasswordAgain(event) {
    this.setData({ passwordAgain: event.detail.value, message: '' })
  },
  updateDraft(event) {
    this.setData({ draft: event.detail.value, message: '' })
  },
  async unlockVault() {
    if (this.data.working || this.data.unlocked) return
    const { password, passwordAgain, exists } = this.data
    const importing = this.importSource
    if (!password) {
      this.setData({ message: '请输入保险库密码。' })
      return
    }
    if (!exists && !importing && (Array.from(password).length < 12 || password !== passwordAgain)) {
      this.setData({ message: '请设置至少 12 个字符的密码，两次输入须一致。' })
      return
    }
    const operation = {}
    this.operation = operation
    this.setData({ working: true, password: '', passwordAgain: '', message: '' })
    try {
      const original = readVault()
      if (Boolean(original) !== exists) throw new Error('保险库已变更，请重新打开页面。')
      const notes = original || importing ? await openVault(original || importing, password) : []
      const ready = original || importing || await sealVault(notes, password)
      if (this.operation !== operation) return
      if (original) {
        if (readVault() !== original) throw new Error('保险库已变更，请重新打开页面。')
      } else {
        writeVault(ready, '')
      }
      this.snapshot = ready
      this.vaultPassword = password
      this.importSource = null
      this.setData({ exists: true, unlocked: true, working: false, notes, importing: false })
    } catch (error) {
      if (this.operation === operation) {
        this.setData({ working: false, message: reason(error, '无法打开保险库，请重试。') })
      }
    }
  },
  editNote(event) {
    if (this.data.working || this.data.draft.trim()) {
      wx.showToast({ title: '请先保存或取消当前编辑', icon: 'none' })
      return
    }
    const note = this.data.notes.find(item => item.id === event.currentTarget.dataset.id)
    if (!note) return
    this.setData({ editingId: note.id, draft: note.text, message: '' })
    wx.pageScrollTo({ selector: '#vault-editor' })
  },
  cancelNote() {
    this.setData({ editingId: null, draft: '', message: '' })
  },
  saveNote() {
    if (!this.data.unlocked || this.data.working) return
    const text = this.data.draft.trim()
    if (!text) {
      this.setData({ message: '请输入笔记内容。' })
      return
    }
    const { notes, editingId } = this.data
    if (editingId !== null) {
      this.saveNotes(notes.map(note => note.id === editingId ? { ...note, text } : note), true)
      return
    }
    const now = new Date()
    let id = now.getTime()
    while (notes.some(note => note.id === id)) id += 1
    this.saveNotes([{ id, text, date: localDateTime(now) }, ...notes], true)
  },
  deleteNote(event) {
    const { id } = event.currentTarget.dataset
    wx.showModal({
      title: '删除这条私密笔记？',
      content: '删除后无法恢复。',
      confirmText: '删除',
      success: ({ confirm }) => {
        if (confirm) this.saveNotes(this.data.notes.filter(note => note.id !== id), false)
      }
    })
  },
  async saveNotes(notes, clearEditor) {
    if (!this.data.unlocked || this.data.working || !this.vaultPassword) return
    const operation = {}
    this.operation = operation
    this.setData({ working: true, message: '' })
    try {
      const sealed = await sealVault(notes, this.vaultPassword)
      if (this.operation !== operation) return
      writeVault(sealed, this.snapshot)
      this.snapshot = sealed
      this.setData({ notes, working: false, ...(clearEditor ? { editingId: null, draft: '' } : {}) })
    } catch (error) {
      if (this.operation === operation) {
        this.setData({ working: false, message: reason(error, '保存失败，原笔记已保留。') })
      }
    }
  },
  chooseVaultBackup() {
    if (this.data.exists || this.data.working) return
    this.pickingFile = true
    this.setData({ password: '', passwordAgain: '', message: '' })
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['json'],
      success: ({ tempFiles }) => {
        try {
          const { path } = tempFiles[0]
          const fs = wx.getFileSystemManager()
          if (fs.statSync(path).size > maxVaultBytes) throw new Error('保险库文件过大。')
          const data = fs.readFileSync(path, 'utf8')
          inspectVaultFile(data)
          this.importSource = data
          this.setData({ importing: true, password: '', passwordAgain: '', message: '' })
        } catch (error) {
          this.setData({ message: reason(error, '无法读取保险库文件。') })
        }
      },
      complete: () => { this.pickingFile = false }
    })
  },
  cancelVaultImport() {
    this.importSource = null
    this.setData({ importing: false, password: '', message: '' })
  },
  exportVaultBackup() {
    if (!this.data.unlocked || this.data.working) return
    wx.showModal({
      title: '导出加密保险库？',
      content: '文件仍需要原密码才能打开。请单独保管密码。',
      confirmText: '导出',
      success: ({ confirm }) => { if (confirm && this.data.unlocked) this.shareVaultBackup() }
    })
  },
  shareVaultBackup() {
    if (!this.data.unlocked || this.data.working || typeof wx.shareFileMessage !== 'function') return
    const fs = wx.getFileSystemManager()
    const fileName = 'xiaoqi-vault-' + Date.now() + '.json'
    const filePath = wx.env.USER_DATA_PATH + '/' + fileName
    const cleanup = () => {
      try { fs.unlinkSync(filePath) } catch (error) {}
    }
    try {
      fs.writeFileSync(filePath, this.snapshot, 'utf8')
      wx.shareFileMessage({ filePath, fileName, complete: cleanup })
    } catch (error) {
      cleanup()
      this.setData({ message: '无法创建保险库备份。' })
    }
  }
})
