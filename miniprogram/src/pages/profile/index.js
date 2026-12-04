const { showTheme, selectTheme, themes } = require('../../shared/theme')

Page({
  data: { theme: 'forest', themes },
  onShow: showTheme,
  selectTheme
})
