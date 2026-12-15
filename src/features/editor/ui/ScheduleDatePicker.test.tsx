import { fireEvent, screen } from '@testing-library/react'
import { renderStudioTest } from '@/shared/ui/renderStudioTest'
import { expect, it, vi } from 'vitest'
import { ScheduleDatePicker } from './ScheduleDatePicker'

it('keeps the selected local time when moving to another month', () => {
  const onChange = vi.fn()
  renderStudioTest(<ScheduleDatePicker value="2099-12-09T14:30" onChange={onChange} disabled={false} />)

  fireEvent.click(screen.getByRole('button', { name: /9 дек. 2099/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }))
  fireEvent.click(screen.getByRole('button', { name: /10 января 2100/ }))
  expect(onChange).toHaveBeenLastCalledWith('2100-01-10T14:30')
})
