const storageKey = 'only-me-mp:theme'
const themes = [
  {
    "id": "forest",
    "label": "森林绿",
    "bg": "#f3f2ec",
    "paper": "#fffefa",
    "ink": "#34463b"
  },
  {
    "id": "cream",
    "label": "奶油色",
    "bg": "#f7efe4",
    "paper": "#fffaf3",
    "ink": "#624c3b"
  },
  {
    "id": "sunset",
    "label": "晚霞粉",
    "bg": "#f8e9e6",
    "paper": "#fff8f5",
    "ink": "#69464b"
  },
  {
    "id": "night",
    "label": "深夜蓝",
    "bg": "#18232d",
    "paper": "#25333e",
    "ink": "#e5eaf0"
  }
]
const defaultTheme = themes[0]

function applyTheme(id) {
  const theme = themes.find(item => item.id === id) || defaultTheme
  const dark = theme.id === 'night'
  wx.setNavigationBarColor({ backgroundColor: theme.bg, frontColor: dark ? '#ffffff' : '#000000' })
  wx.setTabBarStyle({ backgroundColor: theme.paper, color: theme.ink, selectedColor: dark ? '#ffffff' : '#000000', borderStyle: dark ? 'white' : 'black' })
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
