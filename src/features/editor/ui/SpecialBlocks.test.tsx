import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { renderStudioTest } from '@/shared/ui/renderStudioTest'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { expect, it, vi } from 'vitest'
import { newSpecialCard, type RankedItem } from '@/entities/post/specialProject'
import { tiptapToSpecialBlocks, specialBlocksToHtml } from '../lib/specialConverter'
import type { TiptapDoc } from '../lib/tiptapConverter'
import { EditorToolbar } from './EditorToolbar'
import { RankingEditor } from './RankingEditor'
import { SpecialCardEditor } from './SpecialCardEditor'
import { SpecialBlockView } from '@/entities/post/ui/SpecialProject/SpecialBlockView'

it('creates a bullet list through the toolbar and reopens it as a list', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: '<p>Первый пункт</p>',
    editorProps: { handleScrollToSelection: () => true },
  })
  const view = renderStudioTest(<EditorToolbar special editor={editor} onInsertImage={vi.fn()} />)
  try {
    fireEvent.click(screen.getByRole('button', { name: /^Список$/ }))
    const stored = tiptapToSpecialBlocks(editor.getJSON() as unknown as TiptapDoc)
    expect(stored[0]).toEqual({ type: 'text', isLead: false, html: '<ul><li><p>Первый пункт</p></li></ul>' })
    editor.commands.setContent(specialBlocksToHtml(stored, ''))
    expect(editor.getJSON().content?.[0]?.type).toBe('bulletList')
  } finally {
    view.unmount()
    editor.destroy()
  }
})

it('uses one input per rank and can move or delete a row', () => {
  function List() {
    const [items, setItems] = useState<RankedItem[]>([{ title: 'Первая' }, { title: 'Вторая' }])
    return <RankingEditor items={items} onChange={setItems} />
  }
  render(<List />)
  expect(screen.getAllByRole('textbox')).toHaveLength(2)
  fireEvent.keyDown(screen.getByRole('button', { name: 'Переместить позицию 2' }), { key: 'ArrowUp' })
  expect(screen.getByRole('textbox', { name: 'Позиция 1' })).toHaveValue('Вторая')
  fireEvent.click(screen.getByRole('button', { name: 'Удалить позицию 1' }))
  expect(screen.getByRole('textbox', { name: 'Позиция 1' })).toHaveValue('Первая')
  expect(screen.getAllByRole('textbox')).toHaveLength(1)
})

it('edits the image ratio and creates and reuses local taglines inside a card', async () => {
  localStorage.clear()
  const save = vi.fn()
  function Card() {
    const [card, setCard] = useState(newSpecialCard())
    return <SpecialCardEditor compact item={card} onChooseImage={vi.fn()} onChange={next => { setCard(next); save(next) }} />
  }
  renderStudioTest(<Card />)
  fireEvent.change(screen.getByRole('combobox', { name: 'Пропорции изображения' }), { target: { value: '1:1' } })
  const field = screen.getByRole('textbox', { name: 'Тэглайн' })
  fireEvent.change(field, { target: { value: 'Indie' } })
  fireEvent.keyDown(field, { key: 'Enter' })
  await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ taglines: ['Indie'] })))
  fireEvent.change(field, { target: { value: 'Jazz' } })
  fireEvent.keyDown(field, { key: 'Enter' })
  await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ imageRatio: '1:1', taglines: ['Indie', 'Jazz'] })))
  expect(localStorage.getItem('phl-special-card-taglines')).toBe('["Jazz","Indie"]')
  fireEvent.click(screen.getByText('Indie').closest('.mantine-Pill-root')!.querySelector('button')!)
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ taglines: ['Jazz'] }))
  fireEvent.focus(field)
  fireEvent.change(field, { target: { value: 'indi' } })
  fireEvent.click(await screen.findByRole('option', { name: 'Indie' }))
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ taglines: ['Jazz', 'Indie'] }))
})

it('renders compact card taglines before its links and rating', () => {
  render(<SpecialBlockView mediaBase="" block={{ type: 'cards', items: [{
    ...newSpecialCard(), title: 'Фильм', taglines: ['Indie'], rating: '8',
    links: [{ label: 'Кинопоиск', url: 'kinopoisk.ru/film/1' }, { label: 'Некорректная', url: 'javascript:void(0)' }],
  }] }} />)
  const tagline = screen.getByText('Indie')
  const link = screen.getByRole('link', { name: 'Кинопоиск' })
  expect(link).toHaveAttribute('href', 'https://kinopoisk.ru/film/1')
  expect(screen.queryByRole('link', { name: 'Некорректная' })).not.toBeInTheDocument()
  expect(tagline.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(link.compareDocumentPosition(screen.getByLabelText('Рейтинг 8')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('shows only the background rating on a standalone card', () => {
  render(<SpecialBlockView mediaBase="" block={{ type: 'card', items: [{
    ...newSpecialCard(), title: 'Фильм', rating: '10/10',
  }] }} />)
  expect(screen.getByRole('img', { name: 'Рейтинг 10/10' })).toHaveTextContent('10/10')
  expect(screen.getAllByLabelText('Рейтинг 10/10')).toHaveLength(1)
})
