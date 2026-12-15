import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderStudioTest } from '@/shared/ui/renderStudioTest'
import { expect, it, vi } from 'vitest'
import { savePostSocialLinks } from '@/features/admin/actions/savePostSocialLink'
import { SourceLinksEditor } from './SourceLinksEditor'

vi.mock('@/features/admin/actions/savePostSocialLink', () => ({ savePostSocialLinks: vi.fn() }))

it('saves all changed platforms in one request and retains existing links on cancel', async () => {
  const platforms = [{ id: 'telegram', name: 'Telegram' }, { id: 'vk', name: 'ВКонтакте' }]
  const links = [{ socialId: 'telegram', url: 'https://t.me/phlart/42' }]
  const changes = [{ socialId: 'telegram', url: null }, { socialId: 'vk', url: 'https://vk.com/wall-1_42' }]
  vi.mocked(savePostSocialLinks).mockResolvedValue({ success: true, links: changes })
  renderStudioTest(<SourceLinksEditor postId="article" platforms={platforms} links={links} />)

  const button = screen.getByRole('button', { name: 'Афтерпостинг' })
  fireEvent.click(button)
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByLabelText('Ссылка на публикацию в Telegram'), { target: { value: '' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Отменить' }))
  expect(savePostSocialLinks).not.toHaveBeenCalled()

  fireEvent.click(button)
  const reopened = within(screen.getByRole('dialog'))
  const telegram = reopened.getByLabelText('Ссылка на публикацию в Telegram')
  expect(telegram).toHaveValue(links[0].url)
  fireEvent.change(telegram, { target: { value: '' } })
  fireEvent.change(reopened.getByLabelText('Ссылка на публикацию в ВКонтакте'), { target: { value: changes[1].url } })
  fireEvent.click(reopened.getByRole('button', { name: 'Сохранить' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(savePostSocialLinks).toHaveBeenCalledExactlyOnceWith('article', changes)
})
