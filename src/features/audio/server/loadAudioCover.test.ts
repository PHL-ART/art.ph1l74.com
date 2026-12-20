// @vitest-environment node
import sharp from 'sharp'
import { afterEach, expect, it, vi } from 'vitest'
import { loadAudioCover } from './loadAudioCover'

const key = 'media/episode.mp3'

function writeTagSize(buffer: Buffer, offset: number, size: number) {
  for (let index = 0; index < 4; index++) buffer[offset + index] = (size >> (7 * (3 - index))) & 0x7f
}

function frame(version: number, type: number, image: Buffer) {
  const picture = Buffer.concat([Buffer.from('\0image/png\0'), Buffer.from([type, 0]), image])
  const header = Buffer.alloc(10)
  header.write('APIC')
  if (version === 4) writeTagSize(header, 4, picture.length)
  else header.writeUInt32BE(picture.length, 4)
  return Buffer.concat([header, picture])
}

function mp3Tag(payload: Buffer, version = 3) {
  const header = Buffer.from([0x49, 0x44, 0x33, version, 0, 0, 0, 0, 0, 0])
  writeTagSize(header, 6, payload.length)
  return Buffer.concat([header, payload])
}

function storage(file: Buffer) {
  vi.stubEnv('S3_ENDPOINT', 'storage.example.test')
  vi.stubEnv('S3_BUCKET', 'media')
  const fetch = vi.fn(async (_url: URL, options: RequestInit) => {
    const range = new Headers(options.headers).get('Range')!
    const length = Number(range.slice('bytes=0-'.length)) + 1
    return new Response(new Uint8Array(file.subarray(0, length)), { status: 206 })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it.each([3, 4])('extracts the front cover and reads only the ID3v2.%i tag from storage', async version => {
  const png = (background: string) => sharp({ create: { width: 100, height: 100, channels: 3, background } }).png().toBuffer()
  const tag = mp3Tag(Buffer.concat([frame(version, 4, await png('#0000ff')), frame(version, 3, await png('#ff0000'))]), version)
  const fetch = storage(Buffer.concat([tag, Buffer.alloc(4096)]))

  const cover = await loadAudioCover(key)
  expect(cover).not.toBeNull()
  const image = sharp(cover!)
  expect(await image.metadata()).toMatchObject({ format: 'jpeg', width: 384, height: 384 })
  const { channels } = await image.stats()
  expect(channels[0].mean).toBeGreaterThan(240)
  expect(channels[2].mean).toBeLessThan(12)
  expect(fetch.mock.calls.map(([, options]) => new Headers(options.headers).get('Range'))).toEqual([
    'bytes=0-9', `bytes=0-${tag.length - 1}`,
  ])
})

it('checks only the header of an MP3 without an ID3 tag', async () => {
  const fetch = storage(Buffer.alloc(1024, 0xff))
  expect(await loadAudioCover(key)).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('returns no cover for a tag without artwork or beyond the size limit', async () => {
  const fetch = storage(mp3Tag(Buffer.alloc(32)))
  expect(await loadAudioCover(key)).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(2)
  const oversized = storage(Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 127, 127, 127, 127]))
  expect(await loadAudioCover(key)).toBeNull()
  expect(oversized).toHaveBeenCalledTimes(1)
})
