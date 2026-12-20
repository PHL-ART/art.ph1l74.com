import { parseBuffer } from 'music-metadata'
import sharp from 'sharp'
import { getMediaBaseUrl } from '@/shared/lib/getPostUrl'
import { getMediaUrl } from '@/shared/lib/mediaUrl'

const HEADER_BYTES = 10
const MAX_TAG_BYTES = 8 * 1024 * 1024
const COVER_SIZE = 384

async function readPrefix(url: URL, length: number, signal: AbortSignal): Promise<Uint8Array | null> {
  const response = await fetch(url, {
    headers: { Range: `bytes=0-${length - 1}` },
    cache: 'no-store',
    redirect: 'error',
    signal,
  })
  if (response.status !== 206 || !response.body) {
    await response.body?.cancel()
    if (response.status >= 500) throw new Error('Audio storage unavailable')
    return null
  }

  const bytes = new Uint8Array(length)
  let offset = 0
  const reader = response.body.getReader()
  while (true) {
    const { value, done } = await reader.read()
    if (done) return offset === length ? bytes : null
    if (offset + value.byteLength > length) {
      await reader.cancel()
      return null
    }
    bytes.set(value, offset)
    offset += value.byteLength
  }
}

export async function loadAudioCover(key: string): Promise<Buffer | null> {
  const base = getMediaBaseUrl()
  if (!base) return null
  const bucket = new URL(getMediaUrl(`${base}/`, ''))
  const source = new URL(getMediaUrl(key, bucket.href))
  if (source.origin !== bucket.origin || !source.pathname.startsWith(bucket.pathname) ||
    source.username || source.password || source.search || source.hash) return null

  const signal = AbortSignal.timeout(4500)
  const header = await readPrefix(source, HEADER_BYTES, signal)
  if (!header || header[0] !== 0x49 || header[1] !== 0x44 || header[2] !== 0x33) return null
  // The ID3v2 header gives the tag payload length in four 7-bit bytes.
  const size = header.subarray(6, 10)
  if (size.some(byte => byte >= 128)) return null
  const tagBytes = size.reduce((length, byte) => length * 128 + byte, 0)
  if (!tagBytes || tagBytes > MAX_TAG_BYTES) return null

  const tag = await readPrefix(source, HEADER_BYTES + tagBytes, signal)
  if (!tag) return null
  try {
    const { common } = await parseBuffer(tag, { mimeType: 'audio/mpeg' }, { skipPostHeaders: true })
    const picture = common.picture?.find(item => item.type === 'Cover (front)') ?? common.picture?.[0]
    if (!picture?.data.length) return null
    return await sharp(picture.data, { limitInputPixels: 16_000_000 })
      .rotate()
      .resize(COVER_SIZE, COVER_SIZE, { fit: 'cover' })
      .flatten({ background: '#0e0a0b' })
      .jpeg({ quality: 84 })
      .toBuffer()
  } catch {
    return null
  }
}
