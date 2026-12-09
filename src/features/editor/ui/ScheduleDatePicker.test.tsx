import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ScheduleDatePicker } from './ScheduleDatePicker'

it('keeps the selected local time when moving to another month', () => {
  const onChange = vi.fn()
  render(<ScheduleDatePicker value="2099-12-09T14:30" onChange={onChange} disabled={false} />)

  fireEvent.click(screen.getByRole('button', { name: /14:30/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }))
  fireEvent.click(screen.getByRole('button', { name: /10 января 2100/ }))
  expect(onChange).toHaveBeenLastCalledWith('2100-01-10T14:30')
})
