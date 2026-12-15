import { fireEvent, screen, within } from '@testing-library/react'
import { renderStudioTest } from '@/shared/ui/renderStudioTest'
import { expect, it, vi } from 'vitest'
import { CrossPostingDialogButton } from './CrossPostingDialogButton'

it('applies channel switches only when the author confirms', () => {
  const onApply = vi.fn()
  renderStudioTest(<CrossPostingDialogButton providers={[{ id: '1', slug: 'vk', name: 'ВКонтакте' }]} channels={{}} onApply={onApply} />)
  const open = screen.getByRole('button', { name: 'Кросс-постинг' })

  fireEvent.click(open)
  fireEvent.click(screen.getByRole('switch', { name: 'ВКонтакте' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Отменить' }))
  expect(onApply).not.toHaveBeenCalled()

  fireEvent.click(open)
  const toggle = screen.getByRole('switch', { name: 'ВКонтакте' })
  expect(toggle).not.toBeChecked()
  fireEvent.click(toggle)
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'ОК' }))
  expect(onApply).toHaveBeenCalledExactlyOnceWith(['vk'])
})
