const { showTheme } = require('../../shared/theme')

Page({
  data: { theme: 'forest' },
  onShow: showTheme,
  closeCover() {
    wx.navigateBack()
  }
})
