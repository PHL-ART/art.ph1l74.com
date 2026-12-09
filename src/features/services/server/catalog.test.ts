import { expect, it, vi } from 'vitest'
import { parseService, serializeService } from './catalog'

vi.mock('@/shared/lib/prisma', () => ({ prisma: {} }))

it('preserves a stored token when editing, and returns only its presence to the studio', () => {
  const config = { channelId: '@test' }
  const input = { name: 'Telegram', slug: 'telegram', iconUrl: '', crossPostingEnabled: true, apiToken: '', config }
  const existing = { slug: 'telegram', apiToken: 'secret', config }
  const result = parseService(input, existing)
  expect(result.data).toMatchObject({ apiToken: 'secret', crossPostingEnabled: true, config })
  if (!result.data) throw new Error('Expected a valid service')
  const view = serializeService({ id: 'tg', ...result.data, config })
  expect(view).toMatchObject({ hasToken: true, configured: true, config })
  expect(view).not.toHaveProperty('apiToken')
})

it('allows a manual platform and rejects enabling API delivery without the required settings', () => {
  expect(parseService({ name: 'Medium', slug: 'medium' }).data).toMatchObject({ crossPostingEnabled: false })
  expect(parseService({ name: 'Medium', slug: 'medium', crossPostingEnabled: true }).error).toBeTruthy()
  expect(parseService({ name: 'VK', slug: 'vk', crossPostingEnabled: true, apiToken: 'secret' }).error).toBeTruthy()
})
