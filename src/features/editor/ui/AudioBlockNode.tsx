'use client'

import { Node } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { useState } from 'react'
import { isAudioBlock, type AudioBlock } from '@/entities/post/audioBlock'
import { studioField, studioSecondary } from '@/shared/ui/StudioDialog'
import { AudioPickerDialog } from './AudioPickerDialog'
import { specialAction } from './specialControls'

function AudioBlockEditor({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const block: unknown = node.attrs.block
  if (!isAudioBlock(block)) return <NodeViewWrapper />

  const change = (patch: Partial<AudioBlock>) => updateAttributes({ block: { ...block, ...patch } })

  return (
    <NodeViewWrapper className="my-4 space-y-3 border border-white/10 p-3 font-nav text-sm" contentEditable={false}>
      <div className="flex items-center justify-between gap-2">
        <span data-drag-handle className="cursor-grab font-bold">Аудио</span>
        <button type="button" className={specialAction} onClick={deleteNode} aria-label="Удалить блок «Аудио»">×</button>
      </div>
      <label className="block">
        <span className="mb-1 block">Название выпуска</span>
        <input className={studioField} value={block.title} onChange={event => change({ title: event.target.value })} />
      </label>
      <label className="block">
        <span className="mb-1 block">Название серии</span>
        <input className={studioField} value={block.series ?? ''} onChange={event => change({ series: event.target.value })} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={studioSecondary} onClick={() => setPickerOpen(true)}>
          {block.key ? 'Заменить аудио' : 'Выбрать или загрузить аудио'}
        </button>
        {block.key && <span className="min-w-0 break-all text-white/70">{block.key.split('/').pop()}</span>}
      </div>
      {pickerOpen && <AudioPickerDialog onClose={() => setPickerOpen(false)} onPick={key => {
        change({ key })
        setPickerOpen(false)
      }} />}
    </NodeViewWrapper>
  )
}

export const AudioBlockNode = Node.create({
  name: 'audioBlock',
  group: 'block',
  atom: true,
  draggable: true,
  parseHTML: () => [{ tag: '[data-audio-block]' }],
  addAttributes: () => ({
    block: {
      default: null,
      parseHTML: element => {
        try {
          const value: unknown = JSON.parse(decodeURIComponent(element.getAttribute('data-audio-block') ?? ''))
          return isAudioBlock(value) ? value : null
        } catch {
          return null
        }
      },
      renderHTML: attributes => isAudioBlock(attributes.block)
        ? { 'data-audio-block': encodeURIComponent(JSON.stringify(attributes.block)) } : {},
    },
  }),
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes],
  addNodeView: () => ReactNodeViewRenderer(AudioBlockEditor),
})
