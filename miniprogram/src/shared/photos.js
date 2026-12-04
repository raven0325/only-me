const maxPhotos = 4
const maxPhotoBytes = 5 * 1024 * 1024
const maxVideoBytes = 15 * 1024 * 1024

function attachmentDirectory() {
  return wx.env.USER_DATA_PATH + '/diary-photos'
}

function persistAttachments(attachments, created) {
  if (!attachments.some(attachment => attachment.temporary)) return attachments.map(attachment => attachment.path)
  const fs = wx.getFileSystemManager()
  const directory = attachmentDirectory()
  try {
    fs.accessSync(directory)
  } catch (error) {
    fs.mkdirSync(directory, true)
  }

  return attachments.map((attachment, index) => {
    if (!attachment.temporary) return attachment.path
    const extension = attachment.path.match(/\.(?:jpe?g|png|webp|gif|heic|mp4|mov|m4v|webm|mp3)$/i)?.[0] || (attachment.voice ? '.mp3' : attachment.video ? '.mp4' : '.jpg')
    const destination = directory + '/' + Date.now() + '-' + Math.random().toString(36).slice(2) + '-' + index + extension
    created.push(destination)
    fs.copyFileSync(attachment.path, destination)
    return destination
  })
}

function removeAttachments(paths) {
  if (!paths.length) return
  const fs = wx.getFileSystemManager()
  const prefix = attachmentDirectory() + '/'
  for (const path of paths) {
    if (!path.startsWith(prefix) || path.slice(prefix.length).includes('/')) continue
    try {
      fs.unlinkSync(path)
    } catch (error) {
      console.warn('Could not remove local attachment')
    }
  }
}

function previewPhotos(event) {
  const { path, paths } = event.currentTarget.dataset
  wx.previewImage({ current: path, urls: paths })
}

function previewVideo(event) {
  const { path } = event.currentTarget.dataset
  wx.previewMedia({
    sources: [{ url: path, type: 'video' }],
    fail: () => wx.showToast({ title: '无法预览此视频', icon: 'none' })
  })
}

module.exports = { maxPhotos, maxPhotoBytes, maxVideoBytes, persistAttachments, removeAttachments, previewPhotos, previewVideo }
