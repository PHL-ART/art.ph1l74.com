import { render, screen } from '@testing-library/react'
import { afterAll, expect, it, vi } from 'vitest'
import { Analytics } from '../Analytics'

vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_GA_ID', 'G-FIXTURE')
  vi.stubEnv('NEXT_PUBLIC_YANDEX_METRIKA_ID', '123456')
})

vi.mock('next/script', () => ({
  default: ({ id, src }: { id?: string; src?: string }) => <span data-testid={id ?? src} />,
}))

afterAll(() => vi.unstubAllEnvs())

it('waits for consent, then disables both counters on withdrawal without a reload', () => {
  const ym = vi.fn()
  Object.assign(window, { ym })
  const view = render(<Analytics allowed={undefined} />)
  expect(screen.queryByTestId('google-analytics')).toBeNull()
  expect(screen.queryByTestId('yandex-metrika')).toBeNull()
  view.rerender(<Analytics allowed={false} />)
  expect(screen.queryByTestId('yandex-metrika')).toBeNull()
  view.rerender(<Analytics allowed />)
  expect(screen.getByTestId('google-analytics')).toBeInTheDocument()
  expect(screen.getByTestId('yandex-metrika')).toBeInTheDocument()
  view.rerender(<Analytics allowed={false} />)
  expect(window).toHaveProperty('ga-disable-G-FIXTURE', true)
  expect(window).toHaveProperty('disableYaCounter123456', true)
  expect(ym).toHaveBeenCalledWith(123456, 'destruct')
  view.rerender(<Analytics allowed />)
  expect(window).toHaveProperty('ga-disable-G-FIXTURE', false)
  expect(ym).toHaveBeenLastCalledWith(123456, 'init', expect.objectContaining({ webvisor: true }))
})
