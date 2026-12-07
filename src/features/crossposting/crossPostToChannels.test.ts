import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/shared/lib/prisma'
import { telegramProvider } from './providers/telegram'
import { crossPostToChannels } from './crossPostToChannels'

vi.mock('@/shared/lib/prisma', () => ({
  prisma: {
    social: { findMany: vi.fn() },
    post: { findUnique: vi.fn() },
    socialLink: { upsert: vi.fn() },
  },
}))
vi.mock('./providers/telegram', () => ({ telegramProvider: { post: vi.fn() } }))

describe('crossPostToChannels', () => {
  it('keeps a manually attached Telegram original and skips sending a duplicate', async () => {
    vi.mocked(prisma.social.findMany).mockResolvedValueOnce([
      { id: 'tg', slug: 'telegram', apiToken: 'test-token', config: { channelId: '@phlart' } },
    ] as never)
    vi.mocked(prisma.post.findUnique).mockResolvedValueOnce({
      slug: 'grondo-2025', title: 'Гродно', tags: [], mediaFiles: [],
      socialLinks: [{ socialId: 'tg', url: 'https://t.me/phlart/1235' }],
    } as never)
    vi.mocked(telegramProvider.post).mockResolvedValueOnce({ slug: 'telegram', success: true, externalUrl: 'https://t.me/phlart/1400' })

    expect(await crossPostToChannels('post', { telegram: true })).toEqual([
      { slug: 'telegram', success: true, externalUrl: 'https://t.me/phlart/1235', alreadyLinked: true },
    ])
    expect(telegramProvider.post).not.toHaveBeenCalled()
    expect(prisma.socialLink.upsert).not.toHaveBeenCalled()
  })
})
