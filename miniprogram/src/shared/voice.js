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

function stopVoice() {
  if (this.voicePlayer) {
    const player = this.voicePlayer
    this.voicePlayer = null
    player.destroy()
  }
  this.setData({ playingVoice: '' })
}

function toggleVoice(event) {
  const { path } = event.currentTarget.dataset
  const alreadyPlaying = this.data.playingVoice === path
  stopVoice.call(this)
  if (alreadyPlaying) return

  const player = wx.createInnerAudioContext()
  this.voicePlayer = player
  player.onEnded(() => {
    if (this.voicePlayer === player) stopVoice.call(this)
  })
  player.onError(() => {
    if (this.voicePlayer !== player) return
    stopVoice.call(this)
    wx.showToast({ title: '无法播放语音', icon: 'none' })
  })
  this.setData({ playingVoice: path })
  player.src = path
  player.play()
}

module.exports = { startRecording, stopRecording, stopVoice, toggleVoice }
