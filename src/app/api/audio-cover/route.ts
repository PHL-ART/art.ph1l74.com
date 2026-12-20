import { loadAudioCover } from '@/features/audio/server/loadAudioCover'
import { prisma } from '@/shared/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const cacheHeaders = { 'Cache-Control': 'public, max-age=300, s-maxage=3600' }

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get('key')
  if (!key || !/\.mp3$/i.test(key) || Buffer.byteLength(key) > 1024) return new Response(null, { status: 204 })

  try {
    const audio = await prisma.mediaFile.findUnique({ where: { key }, select: { type: true } })
    const cover = audio?.type === 'AUDIO' ? await loadAudioCover(key) : null
    if (!cover) return new Response(null, { status: 204, headers: cacheHeaders })
    return new Response(new Uint8Array(cover), {
      headers: { ...cacheHeaders, 'Content-Type': 'image/jpeg' },
    })
  } catch {
    return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
