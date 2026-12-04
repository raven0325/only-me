const preferenceKey = 'only-me-mp:location'
const scope = 'scope.userLocation'

let preference = ''
let foreground = false
let authorized = false
let asking = false
let phase = 'idle'
let state = { status: 'off', current: null }
const observers = new Set()

function publish(status, current = null) {
  state = { status, current }
  for (const observer of observers) observer(state)
}

function setPreference(value) {
  preference = value
  try {
    wx.setStorageSync(preferenceKey, value)
  } catch (error) {
    // Continue with the user's choice for this session.
  }
}

function locationChanged(result) {
  if (!foreground || !authorized || preference !== 'on') return
  const { latitude, longitude } = result
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return

  publish('live', { latitude, longitude })
}

function stopUpdates() {
  wx.offLocationChange(locationChanged)
  phase = 'stopping'
  wx.stopLocationUpdate({
    complete() {
      phase = 'idle'
      syncUpdates()
    }
  })
}

function syncUpdates() {
  const shouldRun = foreground && authorized && preference === 'on'
  if (!shouldRun && phase === 'active') {
    stopUpdates()
    return
  }
  if (!shouldRun || phase !== 'idle') return

  phase = 'starting'
  publish('waiting')
  wx.onLocationChange(locationChanged)
  wx.startLocationUpdate({
    type: 'gcj02',
    success() {
      phase = 'active'
      syncUpdates()
    },
    fail() {
      wx.offLocationChange(locationChanged)
      phase = 'idle'
      authorized = false
      if (foreground && preference === 'on') publish('unavailable')
    }
  })
}

function enableFromUser() {
  if (asking) return
  asking = true
  function finish(granted) {
    asking = false
    authorized = granted
    setPreference(granted ? 'on' : 'off')
    publish(granted ? 'waiting' : 'denied')
    syncUpdates()
  }

  function confirmScope() {
    wx.getSetting({
      success({ authSetting }) {
        if (authSetting[scope] === true) finish(true)
        else if (authSetting[scope] === false) {
          wx.openSetting({
            success: result => finish(result.authSetting[scope] === true),
            fail: () => finish(false)
          })
        } else {
          wx.authorize({ scope, success: () => finish(true), fail: () => finish(false) })
        }
      },
      fail: () => finish(false)
    })
  }

  if (typeof wx.requirePrivacyAuthorize === 'function') {
    wx.requirePrivacyAuthorize({ success: confirmScope, fail: () => finish(false) })
  } else {
    confirmScope()
  }
}

function onForeground() {
  foreground = true
  if (!preference) {
    try {
      preference = wx.getStorageSync(preferenceKey) || ''
    } catch (error) {
      preference = ''
    }
  }

  if (!preference) {
    setPreference('off')
    wx.showModal({
      title: '启用前台实时定位？',
      content: '打开小程序时更新位置。只有你主动加入并保存日记时，位置才会存到本机。你可以随时在动态页关闭。',
      confirmText: '允许定位',
      cancelText: '暂不开启',
      success: ({ confirm }) => { if (confirm) enableFromUser() }
    })
    return
  }

  if (preference !== 'on') return
  wx.getSetting({
    success({ authSetting }) {
      if (!foreground || preference !== 'on') return
      authorized = authSetting[scope] === true
      if (!authorized) {
        publish('denied')
        syncUpdates()
        return
      }
      syncUpdates()
    },
    fail() {
      if (foreground && preference === 'on') publish('unavailable')
    }
  })
}

function onBackground() {
  foreground = false
  authorized = false
  publish(preference === 'on' ? 'waiting' : 'off')
  syncUpdates()
}

function disable() {
  setPreference('off')
  authorized = false
  publish('off')
  syncUpdates()
}

function subscribe(observer) {
  observers.add(observer)
  observer(state)
  return () => observers.delete(observer)
}

module.exports = { onForeground, onBackground, enableFromUser, disable, subscribe }
