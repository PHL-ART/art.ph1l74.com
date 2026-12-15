import { beforeEach, expect, it, vi } from 'vitest'
import { saveDraft } from './saveDraft'
import type { SpecialProject } from '@/entities/post/specialProject'

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  updateMany: vi.fn(),
  update: vi.fn(),
  findPost: vi.fn(),
  findMedia: vi.fn(),
  revalidate: vi.fn(),
}))
vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: {} }) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }))
vi.mock('@/shared/lib/prisma', () => ({ prisma: { $transaction: mocks.transaction } }))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.transaction.mockImplementation(callback => callback({
    post: { updateMany: mocks.updateMany, update: mocks.update, findUniqueOrThrow: mocks.findPost },
    mediaFile: { findMany: mocks.findMedia },
  }))
  mocks.updateMany.mockResolvedValue({ count: 1 })
  mocks.findPost.mockResolvedValue({ format: 'SPECIAL', title: 'TOP', status: 'DRAFT' })
  mocks.findMedia.mockResolvedValue([])
})

it('saves chapter titles and blocks, then invalidates the previously visited editor', async () => {
  const body: SpecialProject = { version: 1, description: '', originalUrl: '', chapters: [
    { id: 'cinema', title: 'Кино', blocks: [{ type: 'text', html: '<p>Заметка</p>' }] },
    { id: 'music', title: 'Музыка', blocks: [{ type: 'ranking', items: [{ title: 'Трек' }] }] },
  ] }

  await expect(saveDraft('special', { body })).resolves.toEqual({ success: true })
  expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'special' }, data: { body, mediaFiles: { set: [] } } })
  expect(mocks.revalidate).toHaveBeenCalledExactlyOnceWith('/admin/post/special')
  expect(mocks.update.mock.invocationCallOrder[0]).toBeLessThan(mocks.revalidate.mock.invocationCallOrder[0])
})

it('leaves the cached editor alone when saving fails', async () => {
  mocks.updateMany.mockResolvedValue({ count: 0 })
  await expect(saveDraft('special', {})).resolves.toMatchObject({ success: false })
  expect(mocks.revalidate).not.toHaveBeenCalled()
})

it('updates article collection media without detaching files still used elsewhere in the article', async () => {
  const body = { blocks: [
    { type: 'image', key: 'keep.jpg' },
    { type: 'photoCollection', layout: 'slideshow', photos: [{ key: 'new.jpg' }] },
  ] }
  mocks.findPost.mockResolvedValue({
    format: 'ARTICLE', title: 'Статья', status: 'DRAFT',
    body: { blocks: [{ type: 'photoCollection', layout: 'grid', photos: [
      { key: 'keep.jpg' }, { key: 'remove.jpg' },
    ] }] },
  })
  mocks.findMedia.mockResolvedValue([{ id: 'media-new' }])

  await expect(saveDraft('article', { body })).resolves.toEqual({ success: true })
  expect(mocks.findMedia).toHaveBeenCalledWith({ where: { key: { in: ['new.jpg'] }, type: 'IMAGE' }, select: { id: true } })
  expect(mocks.update).toHaveBeenCalledWith({
    where: { id: 'article' },
    data: { body, mediaFiles: { connect: [{ id: 'media-new' }], disconnect: [{ key: 'remove.jpg' }] } },
  })
})
