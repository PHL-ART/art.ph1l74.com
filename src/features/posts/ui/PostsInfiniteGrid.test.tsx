import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { PostPreview } from '@/entities/post/types'
import { PostsInfiniteGrid } from './PostsInfiniteGrid'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('resolves covers on initial render and pagination without S3 environment variables in the browser', async () => {
  vi.stubEnv('S3_ENDPOINT', undefined)
  vi.stubEnv('S3_BUCKET', undefined)
  const first: PostPreview = {
    id: '1', slug: 'first', title: 'First post', coverImageKey: 'media/first.jpg',
    body: [], publishedAt: null, isFeatured: false, categories: [], tags: [],
  }
  const second = { ...first, id: '2', slug: 'second', title: 'Second post', coverImageKey: 'media/second.jpg' }
  const fetchPage = vi.fn().mockResolvedValue({
    ok: true, json: async () => ({ posts: [second], hasMore: false }),
  })
  vi.stubGlobal('fetch', fetchPage)

  let onIntersection: IntersectionObserverCallback | undefined
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) { onIntersection = callback }
    observe() {}
    disconnect() {}
  })

  render(<PostsInfiniteGrid initialPosts={[first]} initialHasMore mediaBase="https://firsts3.ru/bucket" />)
  expect(decodeURIComponent(screen.getByAltText(first.title).getAttribute('src') ?? '')).toContain('/bucket/media/first.jpg')
  await act(async () => {
    onIntersection?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
  })
  expect(fetchPage).toHaveBeenCalledWith('/api/posts?page=2&limit=12')
  expect(decodeURIComponent(screen.getByAltText(second.title).getAttribute('src') ?? '')).toContain('/bucket/media/second.jpg')
})
