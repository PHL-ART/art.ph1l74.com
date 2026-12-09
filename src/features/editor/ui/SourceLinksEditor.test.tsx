import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

    const platform = screen.getByRole('button', { name: 'Telegram' })
    expect(platform).toHaveAccessibleDescription('Ссылка отсутствует')
    fireEvent.click(platform)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Отменить' }))
    expect(savePostSocialLink).not.toHaveBeenCalled()

    fireEvent.click(platform)
    fireEvent.change(screen.getByLabelText('Ссылка на публикацию в Telegram'), { target: { value: 'https://t.me/phlart/42' } })
    expect(within(screen.getByRole('dialog')).getByText('Telegram')).toHaveClass('bg-[#ff3b30]')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(platform).toHaveAccessibleDescription('Ссылка привязана'))
    expect(savePostSocialLink).toHaveBeenNthCalledWith(1, 'article', 'telegram', 'https://t.me/phlart/42')
    fireEvent.click(platform)
    const input = screen.getByLabelText('Ссылка на публикацию в Telegram')
    expect(input).toHaveValue('https://t.me/phlart/42')
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(platform).toHaveAccessibleDescription('Ссылка отсутствует'))
    expect(savePostSocialLink).toHaveBeenNthCalledWith(2, 'article', 'telegram', null)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
