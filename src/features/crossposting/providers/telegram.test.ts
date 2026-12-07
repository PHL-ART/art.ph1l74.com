import { afterEach, describe, expect, it, vi } from 'vitest'
import { telegramProvider } from './telegram'

describe('Telegram publication links', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('gets the public link for a text announcement sent to a numeric channel ID', async () => {
    vi.stubGlobal('fetch', async () => Response.json({
      ok: true,
      result: { message_id: 42, date: 1796630400, chat: { id: -100123, type: 'channel', username: 'phlart' } },
    }))

    const result = await telegramProvider.post({
      title: 'Гродно', tags: [], imageUrls: [], postUrl: 'https://art.ph1l74.com/post/grondo-2025',
    }, { apiToken: 'test-token', config: { channelId: '-100123' } })

    expect(result).toMatchObject({ success: true, externalUrl: 'https://t.me/phlart/42', externalId: '42' })
  })

  it('distinguishes confirmed rejections from lost responses', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ ok: false, error_code: 403, description: 'Forbidden' }, { status: 403 }))
      .mockRejectedValueOnce(new TypeError('Connection lost'))
    vi.stubGlobal('fetch', fetch)
    const payload = { title: 'Гродно', tags: [], imageUrls: [], postUrl: 'https://art.ph1l74.com/post/grondo-2025' }
    const config = { apiToken: 'test-token', config: { channelId: '@phlart' } }

    expect(await telegramProvider.post(payload, config)).toMatchObject({ success: false, deliveryUncertain: false })
    expect(await telegramProvider.post(payload, config)).toMatchObject({ success: false, deliveryUncertain: true })
  })

  it('keeps the article URL in an announcement with a long title', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(Response.json({
      ok: true, result: { message_id: 46, chat: { username: 'test' } },
    }))
    vi.stubGlobal('fetch', fetch)
    const postUrl = 'https://art.ph1l74.com/post/grondo-2025'
    await telegramProvider.post({ title: 'Г'.repeat(1_100), tags: [], imageUrls: [], postUrl }, {
      apiToken: 'test-token', config: { channelId: '@test' },
    })

    const text = JSON.parse(String(fetch.mock.calls[0][1]?.body)).text
    expect(text).toContain(postUrl)
    expect(text.length).toBeLessThanOrEqual(1_024)
  })
})
