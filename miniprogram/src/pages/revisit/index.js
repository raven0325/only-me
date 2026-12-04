const { showTheme } = require('../../shared/theme')
const { revisitDays, todayKey, dueDateFor, readRevisits, revisitStatus, createRevisit, completeRevisit, deleteRevisit } = require('../../shared/revisits')

function errorMessage(error, fallback) {
  return typeof error?.message === 'string' && /[\u4e00-\u9fff]/.test(error.message) ? error.message : fallback
}

Page({
  data: {
    theme: 'forest', mode: 'list', pending: [], due: [], completed: [],
    hasPending: false, hasDue: false, hasCompleted: false,
    title: '', first: '', revisitDays, days: 7, reply: '', selected: null, comparison: null, nextDate: '', message: ''
  },
  onShow() {
    showTheme.call(this)
    this.refresh()
  },
  refresh() {
    const today = todayKey()
    try {
      const waiting = [], due = [], done = []
      for (const record of readRevisits()) {
        const { id, title, createdDate, dueDate, reviewedDate } = record
        const item = { id, title, createdDate, dueDate, reviewedDate }
        const status = revisitStatus(record, today)
        if (status === 'done') done.push(item)
        else if (status === 'due') due.push(item)
        else waiting.push(item)
      }
      const ascending = (a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id
      due.sort(ascending)
      waiting.sort(ascending)
      done.sort((a, b) => b.reviewedDate.localeCompare(a.reviewedDate) || b.id - a.id)
      this.setData({
        pending: waiting, due, completed: done, nextDate: dueDateFor(today, this.data.days), message: '',
        hasPending: Boolean(waiting.length), hasDue: Boolean(due.length), hasCompleted: Boolean(done.length),
      })
    } catch (error) {
      this.setData({ pending: [], due: [], completed: [], hasPending: false, hasDue: false, hasCompleted: false,
        message: errorMessage(error, '暂时无法读取回访记录。') })
    }
  },
  startFirst() {
    this.setData({ mode: 'first', selected: null, comparison: null, message: '' })
  },
  backToList() {
    this.setData({ mode: 'list', selected: null, comparison: null, message: '' })
    this.refresh()
  },
  updateTitle(event) {
    this.setData({ title: event.detail.value, message: '' })
  },
  updateFirst(event) {
    this.setData({ first: event.detail.value, message: '' })
  },
  updateReply(event) {
    this.setData({ reply: event.detail.value, message: '' })
  },
  selectDays(event) {
    const days = Number(event.currentTarget.dataset.days)
    if (!revisitDays.includes(days)) return
    this.setData({ days, nextDate: dueDateFor(todayKey(), days), message: '' })
  },
  saveFirst() {
    if (this.data.mode !== 'first') return
    try {
      const record = createRevisit(this.data.title, this.data.first, this.data.days)
      this.setData({ title: '', first: '', days: 7 })
      this.backToList()
      this.setData({ message: record.dueDate + ' 可回来写第二遍。' })
    } catch (error) {
      this.setData({ message: errorMessage(error, '保存失败，草稿已保留。') })
    }
  },
  openRevisit(event) {
    const { id } = event.currentTarget.dataset
    try {
      const record = readRevisits().find(item => item.id === id)
      if (!record) {
        this.refresh()
        this.setData({ message: '这条回访已不存在。' })
        return
      }
      const status = revisitStatus(record, todayKey())
      if (status === 'done') {
        this.setData({ mode: 'compare', selected: null, comparison: record, message: '' })
      } else if (status === 'due') {
        const reply = this.replyFor === id ? this.data.reply : ''
        this.replyFor = id
        this.setData({ mode: 'second', comparison: null, selected: { id, title: record.title }, reply, message: '' })
      } else {
        this.setData({ mode: 'pending', comparison: null, selected: { id, title: record.title, dueDate: record.dueDate }, message: '' })
      }
    } catch (error) {
      this.setData({ message: errorMessage(error, '暂时无法打开这条回访。') })
    }
  },
  saveSecond() {
    if (this.data.mode !== 'second' || !this.data.selected) return
    try {
      const record = completeRevisit(this.data.selected.id, this.data.reply)
      this.replyFor = null
      this.setData({ mode: 'compare', selected: null, comparison: record, reply: '', message: '' })
    } catch (error) {
      this.setData({ message: errorMessage(error, '保存失败，草稿已保留。') })
    }
  },
  confirmDelete(event) {
    const { id } = event.currentTarget.dataset
    wx.showModal({
      title: '删除这次回访？',
      content: '这件事的两次想法都会删除。',
      confirmText: '删除',
      success: ({ confirm }) => {
        if (!confirm) return
        try {
          deleteRevisit(id)
          if (this.replyFor === id) {
            this.replyFor = null
            this.setData({ reply: '' })
          }
          this.backToList()
        } catch (error) {
          this.setData({ message: errorMessage(error, '删除失败，请稍后重试。') })
        }
      }
    })
  }
})
