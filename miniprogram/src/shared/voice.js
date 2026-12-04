let recorder
let recordingPage

function setRecordingResult(fields) {
  const page = recordingPage
  recordingPage = null
  if (page && !page.voicePageClosed) page.setData({ recording: '', ...fields })
}

function startRecording(page) {
  if (recordingPage) return
  if (!recorder) {
    recorder = wx.getRecorderManager()
    recorder.onStart(() => {
      if (!recordingPage) return
      if (recordingPage.data.recording === 'stopping') recorder.stop()
      else recordingPage.setData({ recording: 'recording' })
    })
    recorder.onStop(({ tempFilePath, duration }) => {
      if (!tempFilePath || !duration) {
        setRecordingResult({ message: '没有录到语音，请重试。' })
        return
      }
      setRecordingResult({ voice: { path: tempFilePath, temporary: true, voice: true } })
    })
    recorder.onError(() => {
      setRecordingResult({ message: '无法录音，请检查微信的麦克风权限后重试。' })
    })
  }
  recordingPage = page
  page.setData({ recording: 'starting', message: '' })
  try {
    recorder.start({ duration: 60000, format: 'mp3', sampleRate: 16000, numberOfChannels: 1, encodeBitRate: 48000 })
  } catch (error) {
    setRecordingResult({ message: '录音启动失败，请重试。' })
  }
}

function stopRecording(page) {
  if (recordingPage !== page || page.data.recording === 'stopping') return
  const wasRecording = page.data.recording === 'recording'
  page.setData({ recording: 'stopping' })
  if (wasRecording) recorder.stop()
}

function stopVoice(resetView = true) {
  clearTimeout(this.voiceStartTimer)
  this.voiceStartTimer = null
  if (this.voicePlayer) {
    const player = this.voicePlayer
    this.voicePlayer = null
    player.destroy()
  }
  if (resetView) this.setData({ playingVoice: '', voicePlaybackLabel: '' })
}

function playbackTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds || 0))
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
}

function toggleVoice(event) {
  const { path } = event.currentTarget.dataset
  const alreadyPlaying = this.data.playingVoice === path
  stopVoice.call(this)
  if (alreadyPlaying || !path) return

  try {
    wx.getFileSystemManager().accessSync(path)
  } catch (error) {
    wx.showToast({ title: '找不到本机录音文件', icon: 'none' })
    return
  }
  const player = wx.createInnerAudioContext()
  this.voicePlayer = player
  const isCurrent = () => this.voicePlayer === player
  const fail = error => {
    if (!isCurrent()) return
    stopVoice.call(this)
    const code = Number.isInteger(error?.errCode) ? '（' + error.errCode + '）' : ''
    wx.showToast({ title: '无法播放语音' + code, icon: 'none' })
  }

  player.onPlay(() => {
    if (isCurrent()) this.setData({ voicePlaybackLabel: '播放中 · 点击停止' })
  })
  player.onTimeUpdate(() => {
    if (!isCurrent()) return
    if (player.currentTime > 0) clearTimeout(this.voiceStartTimer)
    if (!Number.isFinite(player.duration) || player.duration <= 0) return
    const label = playbackTime(player.currentTime) + ' / ' + playbackTime(player.duration) + ' · 停止'
    if (label !== this.data.voicePlaybackLabel) this.setData({ voicePlaybackLabel: label })
  })
  player.onEnded(() => { if (isCurrent()) stopVoice.call(this) })
  player.onError(fail)
  this.setData({ playingVoice: path, voicePlaybackLabel: '正在加载 · 可取消' })
  this.voiceStartTimer = setTimeout(fail, 8000)

  let begun = false
  const begin = () => {
    if (!isCurrent() || begun) return
    begun = true
    try {
      player.volume = 1
      player.src = path
      player.play()
    } catch (error) {
      fail(error)
    }
  }

  if (typeof wx.setInnerAudioOption === 'function') {
    // Apply the route before playback. Older clients can still use their default route.
    try {
      wx.setInnerAudioOption({ obeyMuteSwitch: false, speakerOn: true, mixWithOther: true, complete: begin })
    } catch (error) {
      begin()
    }
  } else {
    player.obeyMuteSwitch = false
    begin()
  }
}

module.exports = { startRecording, stopRecording, stopVoice, toggleVoice }
