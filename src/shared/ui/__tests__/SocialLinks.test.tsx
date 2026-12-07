import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SocialLinks } from '../SocialLinks'

const social = { id: 'medium', name: 'Medium', iconUrl: null }

describe('SocialLinks', () => {
  it('hides the entire block when every link is missing or invalid', () => {
    const { container } = render(<SocialLinks links={[
      { id: 'empty', url: '', social },
      { id: 'invalid', url: 'javascript:alert(1)', social },
    ]} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('identifies the original and keeps unnamed legacy links usable', () => {
    render(<SocialLinks links={[
      { id: 'original', url: 'https://medium.com/p/abc', social, purpose: 'ORIGINAL' },
      { id: 'legacy', url: 'https://t.me/phlart/42', social: { id: 'telegram', name: 'Telegram', iconUrl: null } },
    ]} />)

    expect(screen.getByRole('link', { name: 'Оригинал на Medium' })).toHaveAttribute('href', 'https://medium.com/p/abc')
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', 'https://t.me/phlart/42')
  })
})
