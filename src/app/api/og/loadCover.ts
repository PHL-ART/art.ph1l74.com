import sharp from 'sharp'
import { getMediaBaseUrl } from '@/shared/lib/getPostUrl'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { PREVIEW_IMAGE_SIZE } from '@/shared/lib/publicMetadata'

const MAX_COVER_BYTES = 12 * 1024 * 1024

export async function loadCover(key: string | null): Promise<Buffer | null> {
  const mediaBase = getMediaBaseUrl()
  if (!key || !mediaBase) return null

  try {
    const bucket = new URL(`${mediaBase}/`)
    const imageUrl = new URL(getMediaUrl(key, mediaBase))
    // The public generator can only read objects from this site's media bucket.
    if (imageUrl.origin !== bucket.origin || !imageUrl.pathname.startsWith(bucket.pathname)) return null
    if (imageUrl.username || imageUrl.password || imageUrl.search || imageUrl.hash) return null

    const response = await fetch(imageUrl, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4500),
    })
    if (!response.ok || !response.body) return null

    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let bytes = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_COVER_BYTES) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }

    const { width, height } = PREVIEW_IMAGE_SIZE
    return await sharp(Buffer.concat(chunks), { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(width, height, { fit: 'cover' })
      .jpeg({ quality: 84 })
      .toBuffer()
  } catch {
    return null
  }
}
