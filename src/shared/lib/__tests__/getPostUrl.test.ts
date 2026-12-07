import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

describe('getPostUrl', () => {
  beforeEach(() => {
    vi.stubEnv('S3_ENDPOINT', 'firsts3.ru')
    vi.stubEnv('S3_BUCKET', 'phlart')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('строит path-style URL', async () => {
    const { getPostUrl } = await import('../getPostUrl')
    expect(getPostUrl('photos/abc123.jpg')).toBe('https://firsts3.ru/phlart/photos/abc123.jpg')
  })
  it('работает с вложенными путями', async () => {
    const { getPostUrl } = await import('../getPostUrl')
    expect(getPostUrl('media/2026/cover.png')).toBe('https://firsts3.ru/phlart/media/2026/cover.png')
  })
})
