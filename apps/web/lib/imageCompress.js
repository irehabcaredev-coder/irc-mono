// Files are checked here before they are sent, and photos are made smaller so they upload quickly on a phone connection.

export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024
export const ACCEPT = '.pdf,.jpg,.jpeg,.png,.heic,.heif,application/pdf,image/jpeg,image/png,image/heic,image/heif'

const MAX_SIDE = 2200 // plenty to read a printed report
const QUALITY = 0.82

const extOf = (name = '') => (name.split('.').pop() || '').toLowerCase()
const isPdf = (f) => f.type === 'application/pdf' || extOf(f.name) === 'pdf'
const isImage = (f) => /^image\/(jpeg|png|heic|heif)$/.test(f.type) || ['jpg', 'jpeg', 'png', 'heic', 'heif'].includes(extOf(f.name))

/** Returns a message if the file cannot be uploaded, or '' if it can. */
export function checkFile(file) {
  if (!file) return 'Choose a file to upload'
  if (file.size > MAX_UPLOAD_BYTES) return 'This file is larger than 30 MB. Choose a smaller one.'
  if (!isPdf(file) && !isImage(file)) return 'Only PDF, JPG, PNG or iPhone (HEIC) files can be uploaded'
  return ''
}

/**
 * Makes a photo smaller: scaled down so the longest side is at most 2200 px, saved as JPEG. PDFs are already compressed
 * inside and go as they are. If the browser cannot open the picture (some browsers cannot read iPhone HEIC files) or the
 * result would not be smaller, the original is sent unchanged.
 */
export async function prepareFile(file) {
  if (isPdf(file) || !isImage(file)) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff' // a transparent PNG would turn black as a JPEG
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], `${(file.name || 'photo').replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' })
  } catch {
    return file
  }
}

export const sizeText = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
