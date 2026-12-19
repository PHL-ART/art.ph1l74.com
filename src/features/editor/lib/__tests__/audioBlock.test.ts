import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { expect, it } from 'vitest'
import type { AudioBlock } from '@/entities/post/audioBlock'
import { readPostBlocks } from '@/entities/post/specialProject'
import { AudioBlockNode } from '../../ui/AudioBlockNode'
import { blocksToHtml, tiptapJsonToBlocks, type Block, type TiptapDoc } from '../tiptapConverter'

it('reopens the audio block with the same keys alongside older article blocks', () => {
  const audio: AudioBlock = { type: 'audio', key: 'media/episode.mp3', title: 'Кино & «звук»', series: 'Серия' }
  const blocks: Block[] = [{ type: 'text', html: '<p>Текст</p>', isLead: false }, audio]
  const oldBlocks = [blocks[0], { ...audio, coverKey: 'media/old-manual.png' }]
  for (const stored of [oldBlocks, { blocks: oldBlocks }, { blocks }]) {
    const editor = new Editor({
      extensions: [StarterKit, AudioBlockNode],
      content: blocksToHtml({ blocks: readPostBlocks(stored) as Block[] }),
    })
    try {
      expect(tiptapJsonToBlocks(editor.getJSON() as TiptapDoc).blocks).toEqual(blocks)
    } finally {
      editor.destroy()
    }
  }
})
