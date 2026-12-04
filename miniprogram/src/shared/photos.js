const maxPhotos = 4
const maxPhotoBytes = 5 * 1024 * 1024

function photoDirectory() {
  return wx.env.USER_DATA_PATH + '/diary-photos'
}

function persistPhotos(photos, created) {
  if (!photos.some(photo => photo.temporary)) return photos.map(photo => photo.path)
  const fs = wx.getFileSystemManager()
  const directory = photoDirectory()
  try {
    fs.accessSync(directory)
  } catch (error) {
    fs.mkdirSync(directory, true)
  }

  return photos.map((photo, index) => {
    if (!photo.temporary) return photo.path
    const extension = photo.path.match(/\.(?:jpe?g|png|webp|gif|heic)$/i)?.[0] || '.jpg'
    const destination = directory + '/' + Date.now() + '-' + Math.random().toString(36).slice(2) + '-' + index + extension
    created.push(destination)
    fs.copyFileSync(photo.path, destination)
    return destination
  })
}

function removePhotos(paths) {
  if (!paths.length) return
  const fs = wx.getFileSystemManager()
  const prefix = photoDirectory() + '/'
  for (const path of paths) {
    if (!path.startsWith(prefix) || path.slice(prefix.length).includes('/')) continue
    try {
      fs.unlinkSync(path)
    } catch (error) {
      console.warn('Could not remove local photo')
    }
  }
}

function previewPhotos(event) {
  const { path, paths } = event.currentTarget.dataset
  wx.previewImage({ current: path, urls: paths })
}

module.exports = { maxPhotos, maxPhotoBytes, persistPhotos, removePhotos, previewPhotos }
