const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png'])
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png'])

export function validatePhotoFile(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const validType = ALLOWED_TYPES.has(file.type.toLowerCase()) || ALLOWED_EXTENSIONS.has(ext)
  if (!validType) {
    return 'Please select a valid JPG, JPEG, or PNG image.'
  }
  // Reject absurdly large files (>20MB) before reading into browser memory
  if (file.size > 20 * 1024 * 1024) {
    return 'Image is too large (max 20 MB). Please choose a smaller photo.'
  }
  return null
}

/**
 * Compresses and optionally center-crops a player photograph to a crisp square
 * JPEG Blob in the browser for fast mobile uploads.
 */
export async function compressPlayerPhoto(
  file: File,
  maxDimension = 640,
  targetMaxBytes = 200 * 1024,
  squareCrop = true
): Promise<{ blob: Blob; previewUrl: string; width: number; height: number }> {
  const image = await loadImageFromFile(file)

  let srcX = 0
  let srcY = 0
  let srcW = image.width
  let srcH = image.height
  let width: number
  let height: number

  if (squareCrop) {
    const side = Math.min(image.width, image.height)
    srcX = Math.round((image.width - side) / 2)
    // Bias slightly upward on portraits so faces stay centered
    srcY = Math.round((image.height - side) * 0.25)
    srcW = side
    srcH = side
    const outSide = Math.min(maxDimension, side)
    width = Math.max(1, outSide)
    height = Math.max(1, outSide)
  } else {
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
    width = Math.max(1, Math.round(image.width * scale))
    height = Math.max(1, Math.round(image.height * scale))
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Could not initialize image processor in your browser.')
  }

  // Fill white background for transparent PNGs so JPEG has a clean backdrop
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, srcX, srcY, srcW, srcH, 0, 0, width, height)

  let quality = 0.88
  let blob = await canvasToJpegBlob(canvas, quality)

  while (blob.size > targetMaxBytes && quality > 0.56) {
    quality -= 0.08
    blob = await canvasToJpegBlob(canvas, quality)
  }

  const previewUrl = URL.createObjectURL(blob)
  return { blob, previewUrl, width, height }
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Could not read the selected image file. Please try another photo.'))
    }
    img.src = objectUrl
  })
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Image compression failed.'))
          return
        }
        resolve(blob)
      },
      'image/jpeg',
      quality
    )
  })
}

/**
 * Fetches a remote player photograph and normalizes it into a crisp square-ish
 * portrait JPEG data URL for jsPDF so aspect ratios stay consistent in the PDF.
 */
export async function fetchPhotoAsPdfDataUrl(
  photoUrl: string,
  boxWidthPx = 220,
  boxHeightPx = 240
): Promise<string | null> {
  try {
    const response = await fetch(photoUrl, { mode: 'cors' })
    if (!response.ok) return null
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error('Image decode failed'))
        image.src = objectUrl
      })

      const canvas = document.createElement('canvas')
      canvas.width = boxWidthPx
      canvas.height = boxHeightPx
      const ctx = canvas.getContext('2d')
      if (!ctx) return null

      // Dark navy subtle backdrop + cover-crop centered slightly upward to keep faces framed
      ctx.fillStyle = '#0F172A'
      ctx.fillRect(0, 0, boxWidthPx, boxHeightPx)

      const targetRatio = boxWidthPx / boxHeightPx
      const imgRatio = img.width / img.height

      let sx = 0
      let sy = 0
      let sWidth = img.width
      let sHeight = img.height

      if (imgRatio > targetRatio) {
        sWidth = img.height * targetRatio
        sx = (img.width - sWidth) / 2
      } else {
        sHeight = img.width / targetRatio
        // Bias crop slightly toward top for portrait head/shoulders framing
        sy = Math.max(0, (img.height - sHeight) * 0.22)
      }

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, boxWidthPx, boxHeightPx)

      return canvas.toDataURL('image/jpeg', 0.86)
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  } catch {
    return null
  }
}
