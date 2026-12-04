const storageKey = 'only-me-mp:theme'
const themes = [
  { id: 'forest', label: '素纸', bg: '#f4efe6', paper: '#faf6ed', ink: '#2c2a24', muted: '#645a4b', accent: '#6f5746' },
  { id: 'cream', label: '陶土', bg: '#f2ecdf', paper: '#fcf8ef', ink: '#332a23', muted: '#6b5849', accent: '#79553e' },
  { id: 'sunset', label: '暮霞', bg: '#f2e8e1', paper: '#fbf4ee', ink: '#382a27', muted: '#715952', accent: '#815745' },
  { id: 'night', label: '墨夜', bg: '#25231f', paper: '#2d2a25', ink: '#eee5d4', muted: '#bdb09b', accent: '#d0ac91' }
]
const defaultTheme = themes[0]

function applyTheme(id) {
  const theme = themes.find(item => item.id === id) || defaultTheme
  const dark = theme.id === 'night'
  wx.setNavigationBarColor({ backgroundColor: theme.bg, frontColor: dark ? '#ffffff' : '#000000' })
  wx.setTabBarStyle({ backgroundColor: theme.paper, color: theme.muted, selectedColor: theme.accent, borderStyle: dark ? 'white' : 'black' })
  return theme.id
}

function showTheme() {
  this.setData({ theme: applyTheme(wx.getStorageSync(storageKey)) })
}

function selectTheme(event) {
  const id = event.currentTarget.dataset.id
  try {
    wx.setStorageSync(storageKey, id)
  } catch (error) {
    wx.showToast({ title: '主题保存失败', icon: 'none' })
    return
  }
  this.setData({ theme: applyTheme(id) })
}

module.exports = { themes, showTheme, selectTheme }
