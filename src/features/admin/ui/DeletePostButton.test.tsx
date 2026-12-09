import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { deletePost } from '@/features/admin/actions/deletePost'
import { DeletePostButton } from './DeletePostButton'

vi.mock('@/features/admin/actions/deletePost', () => ({ deletePost: vi.fn() }))

it('waits for confirmation before deleting and updates the caller on success', async () => {
  vi.mocked(deletePost).mockResolvedValue({ success: true })
  const onDeleted = vi.fn()
  render(<DeletePostButton postId="post" title="Гродно" onDeleted={onDeleted} />)

  const button = screen.getByRole('button', { name: 'Удалить' })
  fireEvent.click(button)
  const dialog = screen.getByRole('dialog', { name: 'Удалить пост?' })
  expect(dialog).toHaveTextContent('Гродно')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Отмена' }))
  expect(deletePost).not.toHaveBeenCalled()

  fireEvent.click(button)
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Удалить' }))
  await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('post'))
  expect(deletePost).toHaveBeenCalledExactlyOnceWith('post')
})

it('confirms deletion inside the table row', async () => {
  vi.mocked(deletePost).mockClear().mockResolvedValue({ success: true })
  const onDeleted = vi.fn()
  render(<DeletePostButton postId="archive" title="Материал" onDeleted={onDeleted} inline />)

  fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(deletePost).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Отменить удаление' }))
  fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить удаление' }))
  await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('archive'))
})
