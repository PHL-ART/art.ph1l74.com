import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderStudioTest } from '@/shared/ui/renderStudioTest'
import { expect, it, vi } from 'vitest'
import type { AdminPost } from '../types'
import { ArchiveView } from './ArchiveView'

const mocks = vi.hoisted(() => ({ fetchPosts: vi.fn(), bulkEdit: vi.fn() }))
vi.mock('../lib/fetchAdminPosts', () => ({ fetchAdminPosts: mocks.fetchPosts }))
vi.mock('../actions/bulkEditPublished', () => ({ bulkEditPublished: mocks.bulkEdit }))
vi.mock('../actions/deletePost', () => ({ deletePost: vi.fn() }))

it('requests published special projects when the format filter is selected', async () => {
  mocks.fetchPosts.mockResolvedValue({ posts: [], total: 0, page: 1 })
  renderStudioTest(<ArchiveView selectedPostId={null} onSelectPost={vi.fn()} onDeleted={vi.fn()} onBulkUpdated={vi.fn()}
    taxonomy={{ categories: [], tags: [] }} panelContext={{ tagOptions: [], sourcePlatforms: [], onTagsSaved: vi.fn(), onLinksSaved: vi.fn() }} />)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Только спецпроекты' }))
  await waitFor(() => {
    const params = new URLSearchParams(mocks.fetchPosts.mock.lastCall?.[0])
    expect(params.get('status')).toBe('PUBLISHED')
    expect(params.get('format')).toBe('SPECIAL')
    expect(params.get('page')).toBe('1')
  })
})

it('sends only checked rows with one replacement section and refreshes the archive on success', async () => {
  const posts: AdminPost[] = ['Первый', 'Второй', 'Третий'].map((title, index) => ({
    id: String(index), title, slug: String(index), status: 'PUBLISHED',
    scheduledAt: null, publishedAt: null, updatedAt: null, coverImageKey: null,
    viewCount: 0, categories: [{ slug: 'photo', name: 'Фото' }], tags: [],
  }))
  const updated = posts.map((post, index) => index === 1 ? post : {
    ...post, categories: [{ slug: 'cinema', name: 'Кино' }], tags: [{ name: 'архив' }],
  })
  const taxonomy = {
    categories: [{ id: 'texts', slug: 'texts', name: 'Тексты' }, { id: 'cinema', slug: 'cinema', name: 'Кино' }],
    tags: [{ id: 'archive', slug: 'archive', name: 'архив' }],
  }
  mocks.fetchPosts.mockImplementation(async (query: string) => query === 'mode=taxonomy'
    ? taxonomy : { posts: mocks.bulkEdit.mock.calls.length ? updated : posts, total: posts.length, page: 1 })
  mocks.bulkEdit.mockResolvedValue({ success: true, count: 2 })
  const onBulkUpdated = vi.fn()
  renderStudioTest(<ArchiveView selectedPostId={null} onSelectPost={vi.fn()} onDeleted={vi.fn()} onBulkUpdated={onBulkUpdated}
    taxonomy={taxonomy} panelContext={{ tagOptions: taxonomy.tags, sourcePlatforms: [], onTagsSaved: vi.fn(), onLinksSaved: vi.fn() }} />)

  const table = within(await screen.findByRole('table'))
  fireEvent.click(table.getByRole('checkbox', { name: 'Выбрать все показанные материалы' }))
  fireEvent.click(table.getByRole('checkbox', { name: 'Выбрать: Второй' }))
  const panel = within(screen.getByRole('region', { name: 'Массовое редактирование' }))
  const category = await panel.findByRole('textbox', { name: 'Раздел' })
  fireEvent.focus(category)
  fireEvent.click(await screen.findByRole('option', { name: 'Тексты' }))
  fireEvent.click(category)
  fireEvent.click(await screen.findByRole('option', { name: 'Кино' }))
  expect(category).toHaveValue('Кино')
  fireEvent.focus(panel.getByRole('textbox', { name: 'Добавить теги' }))
  fireEvent.click(await screen.findByRole('option', { name: 'архив' }))
  fireEvent.click(panel.getByRole('button', { name: 'Применить · 2' }))

  await waitFor(() => expect(mocks.bulkEdit).toHaveBeenCalledWith({ postIds: ['0', '2'], categoryId: 'cinema', tagIds: ['archive'] }))
  expect(await screen.findByText('Обновлено материалов: 2')).toBeInTheDocument()
  await waitFor(() => expect(table.getAllByText('архив')).toHaveLength(2))
  expect(onBulkUpdated).toHaveBeenCalledTimes(1)
  expect(table.getByRole('checkbox', { name: 'Выбрать: Первый' })).not.toBeChecked()
})
