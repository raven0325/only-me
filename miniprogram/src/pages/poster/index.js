const { showTheme } = require('../../shared/theme')
const { readEntries } = require('../../shared/entries')

const styles = [
  { name: '素纸', bg: '#f4efe6', ink: '#302820', line: '#a3917c' },
  { name: '陶土', bg: '#eee1d1', ink: '#51392b', line: '#a48265' },
  { name: '暮霞', bg: '#f2e3dd', ink: '#644736', line: '#a78474' },
  { name: '墨夜', bg: '#2b2823', ink: '#eee5d4', line: '#a9947d' }
]

function lineBreaks(context, text, width, maxLines) {
  const lines = []
  let line = ''
  for (const char of text) {
    if (char === '\n' || (line && context.measureText(line + char).width > width)) {
      lines.push(line)
      line = ''
      if (lines.length === maxLines) {
        let last = lines[maxLines - 1]
        while (last && context.measureText(last + '…').width > width) last = Array.from(last).slice(0, -1).join('')
        lines[maxLines - 1] = last + '…'
        return lines
      }
      if (char === '\n') continue
    }
    line += char
  }
  if (line) lines.push(line)
  return lines
}

Page({
  data: {
    theme: 'forest', styles, styleIndex: 0, width: 320, height: 420,
    ready: false, busy: false, error: ''
  },
  onLoad({ id }) {
    const window = wx.getWindowInfo().windowWidth
    const width = Math.max(200, Math.min(360, Math.floor(window * 0.88) - 4))
    this.setData({ width, height: Math.round(width * 1.33) })
    try {
      this.entry = readEntries().find(entry => entry.id === Number(id))
      if (!this.entry) this.setData({ error: '找不到这条日记。' })
    } catch (error) {
      this.setData({ error: '暂时无法读取本机记录。' })
    }
  },
  onShow: showTheme,
  onReady() {
    this.drawPoster()
  },
  selectStyle(event) {
    const styleIndex = Number(event.currentTarget.dataset.index)
    if (!styles[styleIndex] || this.data.busy) return
    this.setData({ styleIndex, ready: false }, () => this.drawPoster())
  },
  drawPoster() {
    if (!this.entry) return
    const { width, height, styleIndex } = this.data
    const palette = styles[styleIndex]
    const { text, date, mood, moodIcon } = this.entry
    const ctx = wx.createCanvasContext('diary-poster', this)
    const inset = Math.round(width * 0.11)
    const textWidth = width - inset * 2
    ctx.setFillStyle(palette.bg)
    ctx.fillRect(0, 0, width, height)
    ctx.setStrokeStyle(palette.line)
    ctx.setLineWidth(1)
    ctx.strokeRect(14, 14, width - 28, height - 28)
    ctx.setFillStyle(palette.ink)
    ctx.setFontSize(14)
    ctx.fillText('小 栖 手 记', inset, 51)
    ctx.setFontSize(12)
    ctx.fillText(date.slice(0, 10), inset, 78)
    if (mood) {
      ctx.fillText((moodIcon ? moodIcon + ' ' : '') + mood, inset, height - 53)
    }
    ctx.setStrokeStyle(palette.line)
    ctx.beginPath()
    ctx.moveTo(inset, 99)
    ctx.lineTo(width - inset, 99)
    ctx.stroke()
    ctx.setFontSize(19)
    const lines = lineBreaks(ctx, text || '', textWidth, Math.max(1, Math.floor((height - 175) / 29)))
    for (const [index, line] of lines.entries()) ctx.fillText(line, inset, 129 + index * 29)
    ctx.draw(false, () => this.setData({ ready: true }))
  },
  sharePoster() {
    if (!this.data.ready || this.data.busy) return
    this.setData({ busy: true })
    wx.canvasToTempFilePath({
      canvasId: 'diary-poster',
      destWidth: this.data.width * 3,
      destHeight: this.data.height * 3,
      success: ({ tempFilePath }) => {
        if (typeof wx.showShareImageMenu === 'function') {
          wx.showShareImageMenu({ path: tempFilePath })
        } else {
          wx.previewImage({ current: tempFilePath, urls: [tempFilePath] })
        }
      },
      fail: () => wx.showToast({ title: '生成海报失败', icon: 'none' }),
      complete: () => this.setData({ busy: false })
    }, this)
  }
})
