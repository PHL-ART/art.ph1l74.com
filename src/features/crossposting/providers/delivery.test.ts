import { afterEach, describe, expect, it, vi } from 'vitest'
import { instagramProvider } from './instagram'
import { threadsProvider } from './threads'
import { vkProvider } from './vk'

const singlePhoto = 'https://test.example/first.jpg'
const payload = {
  title: 'Гродно', text: 'Текст материала', tags: ['street-photo'],
  imageUrls: [singlePhoto], postUrl: 'https://test.example/post/grodno',
}

describe('provider delivery', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('uploads the first ten VK photos in editorial order and saves the wall post ID', async () => {
    const imageUrls = Array.from({ length: 12 }, (_, index) => `https://test.example/${index}.jpg`)
    const downloaded: string[] = []
    const fetch = vi.fn(async (url: string, request?: RequestInit) => {
      if (url.startsWith('https://test.example/')) {
        downloaded.push(url)
        return new Response('image', { headers: { 'Content-Type': 'image/jpeg' } })
      }
      if (url.includes('/photos.getWallUploadServer?')) {
        return Response.json({ response: { upload_url: 'https://vk-upload.example/' } })
      }
      if (url === 'https://vk-upload.example/') return Response.json({ photo: '[]', server: 1, hash: 'test' })
      if (url.endsWith('/photos.saveWallPhoto')) return Response.json({ response: [{ owner_id: -23, id: downloaded.length }] })
      expect(url).toContain('/wall.post')
      expect((request?.body as URLSearchParams).get('attachments'))
        .toBe(Array.from({ length: 10 }, (_, index) => `photo-23_${index + 1}`).join(','))
      return Response.json({ response: { post_id: 50 } })
    })
    vi.stubGlobal('fetch', fetch)

    expect(await vkProvider.post({ ...payload, imageUrls }, { apiToken: 'test', config: { groupId: '23', groupSlug: 'test' } }))
      .toMatchObject({ success: true, externalId: '50', externalUrl: 'https://vk.com/wall-23_50' })
    expect(downloaded).toEqual(imageUrls.slice(0, 10))
  })

  it('keeps the confirmed Instagram ID when the permalink lookup fails', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json({ id: 'container' }))
      .mockResolvedValueOnce(Response.json({ id: 'published' }))
      .mockRejectedValueOnce(new TypeError('Connection lost'))
    vi.stubGlobal('fetch', fetch)

    expect(await instagramProvider.post(payload, { apiToken: 'test', config: { instagramAccountId: 'account' } }))
      .toMatchObject({ success: true, externalId: 'published' })
  })

  it('publishes a text-only Thread and reads its permalink instead of building one from the media ID', async () => {
    const permalink = 'https://www.threads.com/@test/post/shortcode'
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json({ id: 'container' }))
      .mockResolvedValueOnce(Response.json({ id: 'published' }))
      .mockResolvedValueOnce(Response.json({ permalink }))
    vi.stubGlobal('fetch', fetch)

    expect(await threadsProvider.post({ ...payload, imageUrls: [] }, { apiToken: 'test', config: { threadsUserId: 'account' } }))
      .toMatchObject({ success: true, externalId: 'published', externalUrl: permalink })
    const body = fetch.mock.calls[0][1]?.body as URLSearchParams
    expect(body.get('media_type')).toBe('TEXT')
    expect(body.get('text')).toContain(payload.text)
  })
})
