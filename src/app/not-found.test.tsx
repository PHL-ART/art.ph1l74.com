import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import GlobalNotFound from './not-found'

vi.mock('@/entities/category/queries', () => ({
  getPublicCategories: async () => { throw new Error('Database connection refused') },
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/missing',
  useRouter: () => ({ push: vi.fn() }),
}))

it('renders a global 404 with a way back home when PostgreSQL is unavailable', async () => {
  render(await GlobalNotFound())

  expect(screen.getByText('404')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /на главную/i })).toHaveAttribute('href', '/')
})
