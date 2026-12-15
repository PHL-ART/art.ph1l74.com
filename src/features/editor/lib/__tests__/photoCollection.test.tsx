import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { fireEvent, screen } from '@testing-library/react'
import { renderStudioTest } from '@/shared/ui/renderStudioTest'
import { expect, it, vi } from 'vitest'
import { readSpecialProject, specialPublicationError } from '@/entities/post/specialProject'
import { extractPhotoKeys } from '@/shared/lib/extractFirstPhoto'
import { PhotoCollectionNode } from '../../ui/PhotoCollectionNode'
import { LegacyPostBlockNode } from '../../ui/LegacyPostBlockNode'
import { InsertPhotoMenu } from '../../ui/InsertPhotoMenu'
import { blocksToHtml, tiptapJsonToBlocks, type Block, type TiptapDoc } from '../tiptapConverter'
import { specialBlocksToHtml, tiptapToSpecialBlocks } from '../specialConverter'
import { insertMediaBlocks } from '../insertMediaBlocks'

const collection = {
  type: 'photoCollection',
  layout: 'carousel',
  title: 'Парк < вечером >',
  photos: [{ key: 'second.jpg' }, { key: 'first.jpg' }],
} as const
const block = { ...collection, photos: [...collection.photos] }

it('round trips a collection through Tiptap while keeping older article image blocks', () => {
  const legacy: Block = { type: 'photoGrid', columns: 2, photos: [{ s3Key: 'legacy.jpg', caption: 'Снимок' }] }
  const editor = new Editor({
    extensions: [StarterKit, PhotoCollectionNode, LegacyPostBlockNode],
    content: blocksToHtml({ blocks: [legacy, block] }),
  })
  expect(tiptapJsonToBlocks(editor.getJSON() as TiptapDoc).blocks).toEqual([legacy, block])
  editor.destroy()
})

it('reopens a special chapter with a gallery and includes its photos in media extraction', () => {
  const editor = new Editor({
    extensions: [StarterKit, PhotoCollectionNode],
    content: specialBlocksToHtml([block], 'https://example.com'),
  })
  const blocks = tiptapToSpecialBlocks(editor.getJSON() as TiptapDoc)
  expect(blocks).toEqual([block])
  const project = { version: 1, description: '', originalUrl: '', chapters: [{ id: 'one', title: 'Глава', blocks }] }
  expect(readSpecialProject(project)).toEqual(project)
  expect(specialPublicationError('Спецпроект', project)).toBeNull()
  expect(extractPhotoKeys(project)).toEqual(['second.jpg', 'first.jpg'])
  editor.destroy()
})

it('inserts another collection after a selected gallery without replacing it', () => {
  const editor = new Editor({
    extensions: [StarterKit, PhotoCollectionNode],
    content: blocksToHtml({ blocks: [block] }),
  })
  editor.commands.setNodeSelection(0)
  const slideshow = { ...block, layout: 'slideshow' as const }
  insertMediaBlocks(editor, [{ type: 'photoCollection', attrs: { block: slideshow } }])
  const collections = tiptapJsonToBlocks(editor.getJSON() as TiptapDoc).blocks.filter(item => item.type === 'photoCollection')
  expect(collections).toEqual([block, slideshow])
  editor.destroy()
})

it('offers the four media blocks and passes the selected type to the editor', () => {
  const select = vi.fn()
  renderStudioTest(<InsertPhotoMenu onSelect={select} />)
  const trigger = screen.getByRole('button', { name: 'Картинки' })
  fireEvent.click(trigger)
  for (const name of ['Фотография', 'Карусель', 'Галерея-сетка', 'Слайдшоу']) {
    expect(screen.getByRole('menuitem', { name })).toBeVisible()
  }
  fireEvent.click(screen.getByRole('menuitem', { name: 'Слайдшоу' }))
  expect(select).toHaveBeenCalledWith('slideshow')
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
})
