import { join } from 'node:path'
import sharp from 'sharp'
import { PREVIEW_IMAGE_SIZE, SITE_NAME } from '@/shared/lib/publicMetadata'
import { loadCover } from './loadCover'

export const runtime = 'nodejs'

const { width, height } = PREVIEW_IMAGE_SIZE
const margin = 66
const logoSize = 72
const logoTop = height - 48 - logoSize
const fontfile = join(process.cwd(), 'public/fonts/manrope-bold.ttf')
const logoFile = join(process.cwd(), 'public/logo-white.svg')

function renderText(text: string, size: number, maxWidth: number, maxHeight?: number) {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return sharp({
    text: {
      text: `<span foreground="#ffffff">${escaped}</span>`,
      font: `Manrope Bold ${size}`,
      fontfile,
      width: maxWidth,
      height: maxHeight,
      spacing: -Math.round(size / 4),
      wrap: 'word-char',
      rgba: true,
    },
  }).png().toBuffer({ resolveWithObject: true })
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const headline = searchParams.get('title')?.replace(/\s+/g, ' ').trim() || SITE_NAME
  const shortened = headline.length > 240 ? `${headline.slice(0, 239).trimEnd()}…` : headline
  const title = shortened === SITE_NAME ? shortened : shortened.toLocaleLowerCase('ru-RU')
  const category = searchParams.get('category')?.trim().slice(0, 56).toLocaleUpperCase('ru-RU')
  const coverKey = searchParams.get('cover')
  const fontSize = title.length > 105 ? 52 : title.length > 64 ? 68 : title.length > 32 ? 88 : 108
  const titleWidth = width - 2 * margin
  const titleHeight = logoTop - 100

  const [cover, logo, initialTitle, label] = await Promise.all([
    loadCover(coverKey),
    sharp(logoFile).resize(logoSize, logoSize).png().toBuffer(),
    renderText(title, fontSize, titleWidth),
    category ? renderText(category, 21, 460) : null,
  ])
  const heading = initialTitle.info.height > titleHeight
    ? await renderText(title, fontSize, titleWidth, titleHeight)
    : initialTitle

  const gradient = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs>
        <linearGradient id="overlay" x1="0" y1="0" x2="1" y2="0.55">
          <stop offset="0" stop-color="${cover ? '#0e0a0b' : '#261518'}" stop-opacity="${cover ? '0.82' : '1'}"/>
          <stop offset="1" stop-color="#0e0a0b" stop-opacity="${cover ? '0.44' : '1'}"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#overlay)"/>
    </svg>
  `)
  const layers: sharp.OverlayOptions[] = [
    { input: gradient },
    { input: heading.data, left: margin, top: Math.round((logoTop + 36 - heading.info.height) / 2) },
    { input: logo, left: margin, top: logoTop },
  ]
  if (label) {
    layers.push({
      input: label.data,
      left: width - margin - label.info.width,
      top: height - 48 - label.info.height,
    })
  }

  const background = cover ? sharp(cover) : sharp({ create: { width, height, channels: 3, background: '#0e0a0b' } })
  const image = await background.composite(layers).png().toBuffer()
  return new Response(new Uint8Array(image), {
    headers: {
      'content-type': 'image/png',
      'cache-control': coverKey && !cover ? 'public, max-age=60' : 'public, max-age=3600',
    },
  })
}
