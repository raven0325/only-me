const location = require('./shared/location')

App({
  onShow: location.onForeground,
  onHide: location.onBackground
})
