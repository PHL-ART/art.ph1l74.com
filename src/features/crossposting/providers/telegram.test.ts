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
})
