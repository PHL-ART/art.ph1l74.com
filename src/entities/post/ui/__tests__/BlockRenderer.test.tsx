import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { BlockRenderer } from '../BlockRenderer'
vi.mock('@/shared/lib/getPostUrl', () => ({
  getPostUrl: (key: string) => key.startsWith('http') ? key : `https://firsts3.ru/phlart/${key}`,
}))

describe('BlockRenderer', () => {
  it('рендерит text блок', () => {
    render(<BlockRenderer blocks={[{ type: 'text', html: '<p>Привет мир</p>' }]} />)
    expect(screen.getByText('Привет мир')).toBeInTheDocument()
  })
  it('рендерит quote с автором', () => {
    render(<BlockRenderer blocks={[{ type: 'quote', text: 'Цитата', author: 'Автор' }]} />)
    expect(screen.getByText('Цитата')).toBeInTheDocument()
    expect(screen.getByText('— Автор')).toBeInTheDocument()
  })
  it('рендерит heading h2', () => {
    render(<BlockRenderer blocks={[{ type: 'heading', level: 2, text: 'Заголовок' }]} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Заголовок' })).toBeInTheDocument()
  })
  it('рендерит photo с img', () => {
    render(<BlockRenderer blocks={[{ type: 'photo', s3Key: 'photos/test.jpg', caption: 'Подпись' }]} />)
    expect(screen.getByRole('img')).toBeInTheDocument()
    expect(screen.getByText('Подпись')).toBeInTheDocument()
  })
  it('не падает на пустом массиве', () => {
    render(<BlockRenderer blocks={[]} />)
  })

  it('opens one gallery and navigates images across supported block types in editorial order', () => {
    render(<BlockRenderer blocks={[
      { type: 'photo', s3Key: 'one.jpg', caption: 'Первая' },
      { type: 'photoGrid', columns: 2, photos: [{ s3Key: 'two.jpg', caption: 'Вторая' }] },
      { type: 'panorama', s3Key: 'three.jpg', caption: 'Третья' },
    ]} />)

    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /вторая/i }))
    const gallery = screen.getByRole('dialog')
    expect(within(gallery).getByRole('img', { name: 'Вторая' })).toBeInTheDocument()
    fireEvent.keyDown(gallery, { key: 'ArrowRight' })
    expect(within(gallery).getByRole('img', { name: 'Третья' })).toBeInTheDocument()
    fireEvent.click(within(gallery).getByRole('button', { name: /предыдущ/i }))
    expect(within(gallery).getByRole('img', { name: 'Вторая' })).toBeInTheDocument()
  })

  it('skips missing or malformed legacy image references and keeps valid photos', () => {
    render(<BlockRenderer blocks={[
      { type: 'image', key: '' },
      { type: 'image', key: 'https://' },
      { type: 'photo', s3Key: 'one.jpg', caption: 'Сохранившееся фото' },
    ]} />)

    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('img', { name: 'Сохранившееся фото' })).toBeInTheDocument()
  })

  it('keeps new collections separate from one another and from legacy photographs', () => {
    render(<BlockRenderer blocks={[
      { type: 'photo', s3Key: 'before.jpg', caption: 'До галереи' },
      { type: 'photoCollection', layout: 'grid', photos: [
        { key: 'first.jpg', caption: 'Начало сетки' }, { key: 'last.jpg', caption: 'Конец сетки' },
      ] },
      { type: 'photoCollection', layout: 'carousel', photos: [{ key: 'carousel.jpg', caption: 'Кадр карусели' }] },
      { type: 'photo', s3Key: 'after.jpg', caption: 'После галереи' },
    ]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Начало сетки' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' })
    expect(within(dialog).getByRole('img', { name: 'Начало сетки' })).toBeInTheDocument()
    fireEvent.keyDown(dialog, { key: 'ArrowRight' })
    fireEvent.keyDown(dialog, { key: 'ArrowRight' })
    expect(within(dialog).getByRole('img', { name: 'Конец сетки' })).toBeInTheDocument()
    expect(within(dialog).getByText('2 / 2')).toBeInTheDocument()
    fireEvent.keyDown(dialog, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Кадр карусели' }))
    expect(within(screen.getByRole('dialog')).getByText('1 / 1')).toBeInTheDocument()
  })

  it('navigates with horizontal swipes and closes only on a deliberate upward swipe', () => {
    render(<BlockRenderer blocks={[
      { type: 'photo', s3Key: 'one.jpg', caption: 'Первая' },
      { type: 'photo', s3Key: 'two.jpg', caption: 'Вторая' },
    ]} />)

    fireEvent.click(screen.getByRole('button', { name: /первая/i }))
    const gallery = screen.getByRole('dialog')
    function swipe(x: number, y: number) {
      fireEvent.touchStart(gallery, { touches: [{ identifier: 1, clientX: 160, clientY: 220 }] })
      fireEvent.touchEnd(gallery, { changedTouches: [{ identifier: 1, clientX: x, clientY: y }] })
    }

    swipe(150, 214)
    expect(within(gallery).getByRole('img', { name: 'Первая' })).toBeInTheDocument()
    swipe(70, 216)
    expect(within(gallery).getByRole('img', { name: 'Вторая' })).toBeInTheDocument()
    swipe(252, 224)
    expect(within(gallery).getByRole('img', { name: 'Первая' })).toBeInTheDocument()
    swipe(164, 310)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    swipe(165, 124)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
