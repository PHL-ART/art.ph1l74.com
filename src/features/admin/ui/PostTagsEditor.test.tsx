import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderStudioTest } from '@/shared/ui/renderStudioTest'
import { updatePostTags } from '../actions/updatePostTags'
import type { AdminPost } from '../types'
import { PostTagsEditor } from './PostTagsEditor'

vi.mock('../actions/updatePostTags', () => ({ updatePostTags: vi.fn() }))

it('discards unsaved tags on blur and persists them only when confirmed', async () => {
  const options = [{ id: 'one', name: 'Кино', slug: 'cinema' }, { id: 'two', name: 'Фото', slug: 'photo' }]
  const post: AdminPost = {
    id: 'post', status: 'PUBLISHED', title: 'Выпуск', slug: 'post', categories: [],
    tags: [options[0]], publishedAt: null, scheduledAt: null, updatedAt: null, coverImageKey: null, viewCount: 0,
  }
  const onSaved = vi.fn()
  vi.mocked(updatePostTags).mockResolvedValue({ success: true, tags: options })
  renderStudioTest(<><PostTagsEditor post={post} options={options} onSaved={onSaved} /><button>Вне редактора тегов</button></>)

  async function addTag() {
    fireEvent.click(screen.getByRole('button', { name: 'Редактировать теги' }))
    const field = screen.getByRole('textbox', { name: 'Теги' })
    fireEvent.focus(field)
    fireEvent.click(await screen.findByRole('option', { name: 'Фото' }))
    return field
  }

  const draft = await addTag()
  expect(screen.getByRole('button', { name: 'Изменить теги' })).toBeVisible()
  fireEvent.blur(draft, { relatedTarget: screen.getByRole('button', { name: 'Вне редактора тегов' }) })
  expect(screen.queryByRole('button', { name: 'Изменить теги' })).toBeNull()
  expect(updatePostTags).not.toHaveBeenCalled()

  const secondDraft = await addTag()
  const save = screen.getByRole('button', { name: 'Изменить теги' })
  fireEvent.blur(secondDraft, { relatedTarget: save })
  fireEvent.click(save)
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(options))
  expect(updatePostTags).toHaveBeenCalledExactlyOnceWith('post', ['one', 'two'])
})
