import { afterEach, describe, expect, it, vi } from 'vitest'
import { telegramProvider } from './telegram'

describe('Telegram publication links', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('gets the public link for a text post sent to a numeric channel ID', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(Response.json({
      ok: true,
      result: { message_id: 42, date: 1796630400, chat: { id: -100123, type: 'channel', username: 'phlart' } },
    }))

    vi.stubGlobal('fetch', fetch)
    const result = await telegramProvider.post({
      title: 'Гродно', text: 'Текст материала', tags: [], imageUrls: [], postUrl: 'https://art.ph1l74.com/post/grondo-2025',
    }, { apiToken: 'test-token', config: { channelId: '-100123' } })

    expect(String(fetch.mock.calls[0][1]?.body)).toContain('Текст материала')
    expect(result).toMatchObject({ success: true, externalUrl: 'https://t.me/phlart/42', externalId: '42' })
  })

  it('distinguishes confirmed rejections from lost responses', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ ok: false, error_code: 403, description: 'Forbidden' }, { status: 403 }))
      .mockRejectedValueOnce(new TypeError('Connection lost'))
    vi.stubGlobal('fetch', fetch)
    const payload = { title: 'Гродно', text: 'Текст материала', tags: [], imageUrls: [], postUrl: 'https://art.ph1l74.com/post/grondo-2025' }
    const config = { apiToken: 'test-token', config: { channelId: '@phlart' } }

    expect(await telegramProvider.post(payload, config)).toMatchObject({ success: false, deliveryUncertain: false })
    expect(await telegramProvider.post(payload, config)).toMatchObject({ success: false, deliveryUncertain: true })
  })

  it.each([1, 12])('preserves order and caption for %i supplied photos', async count => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(Response.json({
      ok: true, result: count === 1 ? { message_id: 46 } : [{ message_id: 46 }],
    }))
    vi.stubGlobal('fetch', fetch)
    const imageUrls = Array.from({ length: count }, (_, index) => `https://test.example/${index}.jpg`)
    const result = await telegramProvider.post({
      title: 'Гродно', text: 'Текст материала', tags: [], imageUrls, postUrl: 'https://test.example/post/grodno',
    }, { apiToken: 'test-token', config: { channelId: '-100123' } })

    expect(result).toMatchObject({ success: true, externalId: '46' })
    const [url, request] = fetch.mock.calls[0]
    const body = JSON.parse(String(request?.body))
    if (count === 1) {
      expect(url).toEqual(expect.stringContaining('/sendPhoto'))
      expect(body).toMatchObject({ photo: imageUrls[0], caption: expect.stringContaining('Текст материала') })
    } else {
      expect(url).toEqual(expect.stringContaining('/sendMediaGroup'))
      expect(body.media.map((item: { media: string }) => item.media)).toEqual(imageUrls.slice(0, 10))
      expect(body.media[0].caption).toContain('Текст материала')
    }
  })

  it('keeps the article URL in a text post with a long title', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(Response.json({
      ok: true, result: { message_id: 46, chat: { username: 'test' } },
    }))
    vi.stubGlobal('fetch', fetch)
    const postUrl = 'https://art.ph1l74.com/post/grondo-2025'
    await telegramProvider.post({ title: 'Г'.repeat(4_200), text: '', tags: [], imageUrls: [], postUrl }, {
      apiToken: 'test-token', config: { channelId: '@test' },
    })

    const text = JSON.parse(String(fetch.mock.calls[0][1]?.body)).text
    expect(text).toContain(postUrl)
    expect(text.length).toBeLessThanOrEqual(4_096)
  })
})
