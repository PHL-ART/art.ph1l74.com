import { fireEvent, render, screen, within } from '@testing-library/react'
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

    fireEvent.focus(screen.getByLabelText('Площадки афтер-постинга'))
    fireEvent.mouseDown(screen.getByText('Telegram'))
    fireEvent.change(screen.getByLabelText('Ссылка на публикацию в Telegram'), { target: { value: 'https://t.me/phlart/42' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Ссылка сохранена')).toBeInTheDocument()
    expect(savePostSocialLink).toHaveBeenNthCalledWith(1, 'article', 'telegram', 'https://t.me/phlart/42')
    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Удалить' }))
    expect(await screen.findByText('Ссылка удалена')).toBeInTheDocument()
    expect(savePostSocialLink).toHaveBeenNthCalledWith(2, 'article', 'telegram', null)
    expect(screen.queryByRole('button', { name: 'Удалить' })).toBeNull()
  })
})
