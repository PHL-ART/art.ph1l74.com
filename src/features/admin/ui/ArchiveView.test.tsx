import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { AdminPost } from '../types'
import { ArchiveView } from './ArchiveView'

const mocks = vi.hoisted(() => ({ fetchPosts: vi.fn(), bulkEdit: vi.fn() }))
vi.mock('../lib/fetchAdminPosts', () => ({ fetchAdminPosts: mocks.fetchPosts }))
vi.mock('../actions/bulkEditPublished', () => ({ bulkEditPublished: mocks.bulkEdit }))
vi.mock('../actions/deletePost', () => ({ deletePost: vi.fn() }))

it('sends only checked rows with one replacement section and refreshes the archive on success', async () => {
  const posts: AdminPost[] = ['Первый', 'Второй', 'Третий'].map((title, index) => ({
    id: String(index), title, slug: String(index), status: 'PUBLISHED',
    scheduledAt: null, publishedAt: null, updatedAt: null, coverImageKey: null,
    viewCount: 0, categories: [{ slug: 'photo', name: 'Фото' }], tags: [],
  }))
  const updated = posts.map((post, index) => index === 1 ? post : {
    ...post, categories: [{ slug: 'cinema', name: 'Кино' }], tags: [{ name: 'архив' }],
  })
  mocks.fetchPosts.mockImplementation(async (query: string) => query === 'mode=taxonomy' ? {
    categories: [{ id: 'texts', name: 'Тексты' }, { id: 'cinema', name: 'Кино' }],
    tags: [{ id: 'archive', name: 'архив' }],
  } : { posts: mocks.bulkEdit.mock.calls.length ? updated : posts })
  mocks.bulkEdit.mockResolvedValue({ success: true, count: 2 })
  const onBulkUpdated = vi.fn()
  render(<ArchiveView selectedPostId={null} onSelectPost={vi.fn()} onDeleted={vi.fn()} onBulkUpdated={onBulkUpdated} />)

  const table = within(await screen.findByRole('table'))
  fireEvent.click(table.getByRole('checkbox', { name: 'Выбрать все показанные материалы' }))
  fireEvent.click(table.getByRole('checkbox', { name: 'Выбрать: Второй' }))
  const panel = within(screen.getByRole('region', { name: 'Массовое редактирование' }))
  const category = await panel.findByRole('textbox', { name: 'Раздел' })
  fireEvent.focus(category)
  fireEvent.mouseDown(panel.getByText('Тексты'))
  fireEvent.click(category)
  fireEvent.mouseDown(panel.getByText('Кино'))
  expect(panel.queryByRole('button', { name: 'Убрать Тексты' })).not.toBeInTheDocument()
  fireEvent.focus(panel.getByRole('textbox', { name: 'Добавить теги' }))
  fireEvent.mouseDown(panel.getByText('архив'))
  fireEvent.click(panel.getByRole('button', { name: 'Применить · 2' }))

  await waitFor(() => expect(mocks.bulkEdit).toHaveBeenCalledWith({ postIds: ['0', '2'], categoryId: 'cinema', tagIds: ['archive'] }))
  expect(await screen.findByText('Обновлено материалов: 2')).toBeInTheDocument()
  await waitFor(() => expect(table.getAllByText('архив')).toHaveLength(2))
  expect(onBulkUpdated).toHaveBeenCalledTimes(1)
  expect(table.getByRole('checkbox', { name: 'Выбрать: Первый' })).not.toBeChecked()
})
