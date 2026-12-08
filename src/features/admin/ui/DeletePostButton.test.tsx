import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { deletePost } from '@/features/admin/actions/deletePost'
import { DeletePostButton } from './DeletePostButton'

vi.mock('@/features/admin/actions/deletePost', () => ({ deletePost: vi.fn() }))
afterEach(() => vi.restoreAllMocks())

it('waits for confirmation before deleting and updates the caller on success', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.mocked(deletePost).mockResolvedValue({ success: true })
  const onDeleted = vi.fn()
  render(<DeletePostButton postId="post" title="Гродно" onDeleted={onDeleted} />)

  const button = screen.getByRole('button', { name: 'Удалить' })
  fireEvent.click(button)
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Гродно'))
  expect(deletePost).not.toHaveBeenCalled()

  fireEvent.click(button)
  await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('post'))
  expect(deletePost).toHaveBeenCalledExactlyOnceWith('post')
})
