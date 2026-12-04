const maxPhotos = 9
const maxPhotoBytes = 5 * 1024 * 1024
const maxVideoBytes = 15 * 1024 * 1024

function attachmentDirectory() {
  return wx.env.USER_DATA_PATH + '/diary-photos'
}

function managedAttachment(path) {
  const prefix = attachmentDirectory() + '/'
  return typeof path === 'string' && path.startsWith(prefix) && /^\d+-[a-z0-9-]+\.[a-z0-9]+$/i.test(path.slice(prefix.length))
}

function attachmentPath(fs, extension) {
  const directory = attachmentDirectory()
  try {
    fs.accessSync(directory)
  } catch (error) {
    fs.mkdirSync(directory, true)
  }
  return directory + '/' + Date.now() + '-' + Math.random().toString(36).slice(2) + extension
}

function persistAttachments(attachments, created) {
  if (!attachments.some(attachment => attachment.temporary)) return attachments.map(attachment => attachment.path)
  const fs = wx.getFileSystemManager()

  return attachments.map(attachment => {
    if (!attachment.temporary) return attachment.path
    const extension = attachment.extension || attachment.path.match(/\.(?:jpe?g|png|webp|gif|heic|mp4|mov|m4v|webm|mp3|m4a|aac|wav|ogg)$/i)?.[0] || (attachment.voice ? '.mp3' : attachment.video ? '.mp4' : '.jpg')
    const destination = attachmentPath(fs, extension)
    created.push(destination)
    fs.copyFileSync(attachment.path, destination)
    return destination
  })
}

function removeAttachments(paths) {
  if (!paths.length) return
  const fs = wx.getFileSystemManager()
  for (const path of paths) {
    if (!managedAttachment(path)) continue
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

module.exports = { maxPhotos, maxPhotoBytes, maxVideoBytes, persistAttachments, removeAttachments, managedAttachment, attachmentPath, previewPhotos, previewVideo }
