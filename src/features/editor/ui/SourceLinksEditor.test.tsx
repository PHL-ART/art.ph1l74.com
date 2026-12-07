import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { savePostSocialLink } from '@/features/admin/actions/savePostSocialLink'
import { SourceLinksEditor } from './SourceLinksEditor'

vi.mock('@/features/admin/actions/savePostSocialLink', () => ({ savePostSocialLink: vi.fn() }))

describe('SourceLinksEditor', () => {
  it('saves and removes a link independently of the article editor', async () => {
    vi.mocked(savePostSocialLink)
      .mockResolvedValueOnce({ success: true, url: 'https://t.me/phlart/42' })
      .mockResolvedValueOnce({ success: true, url: null })
    render(<SourceLinksEditor postId="article" platforms={[{ id: 'telegram', name: 'Telegram' }]} links={[]} />)

    fireEvent.change(screen.getByLabelText('Ссылки на публикации'), { target: { value: 'telegram' } })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'https://t.me/phlart/42' } })
    fireEvent.change(screen.getByLabelText('Назначение ссылки'), { target: { value: 'ORIGINAL' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Ссылка сохранена')).toBeInTheDocument()
    expect(savePostSocialLink).toHaveBeenNthCalledWith(1, 'article', 'telegram', 'https://t.me/phlart/42', 'ORIGINAL')
    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))

    expect(await screen.findByText('Ссылка удалена')).toBeInTheDocument()
    expect(savePostSocialLink).toHaveBeenNthCalledWith(2, 'article', 'telegram', null, null)
    expect(screen.queryByRole('button', { name: 'Удалить' })).toBeNull()
  })
})
