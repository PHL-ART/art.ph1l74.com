'use client'

import { Node } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { isLegacyEditorBlock } from '../lib/tiptapConverter'
import { specialAction } from './specialControls'

const labels = { photo: 'Фотография', photoGrid: 'Галерея', panorama: 'Панорама', quote: 'Цитата', embed: 'Вставка' }

function LegacyPostBlock({ node, deleteNode }: NodeViewProps) {
  const mediaBase = useMediaBaseUrl()
  const block: unknown = node.attrs.block
  if (!isLegacyEditorBlock(block)) return <NodeViewWrapper />
  const photos = block.type === 'photo' || block.type === 'panorama' ? [block] :
    block.type === 'photoGrid' ? block.photos : []
  return (
    <NodeViewWrapper className="my-4 space-y-2 border border-white/10 p-3" contentEditable={false}>
      <div className="flex items-center justify-between gap-2 text-sm text-white/75">
        <span data-drag-handle className="cursor-grab">{labels[block.type]}</span>
        <button type="button" className={specialAction} onClick={deleteNode}
          aria-label={`Удалить блок «${labels[block.type]}»`}>×</button>
      </div>
      {block.type === 'quote' && <p>{block.text}</p>}
      {photos.length > 0 && <div className="flex flex-wrap gap-2">
        {photos.map((photo, index) => {
          const src = normalizePublicLink(getMediaUrl(photo.s3Key, mediaBase))
          // eslint-disable-next-line @next/next/no-img-element -- A fixed studio thumbnail.
          return src && <img key={index} src={src} alt={photo.caption ?? ''} loading="lazy"
            style={{ height: 80, margin: 0 }} className="object-contain" />
        })}
      </div>}
    </NodeViewWrapper>
  )
}

export const LegacyPostBlockNode = Node.create({
  name: 'legacyPostBlock',
  group: 'block',
  atom: true,
  draggable: true,
  parseHTML: () => [{ tag: '[data-legacy-post-block]' }],
  addAttributes: () => ({
    block: {
      default: null,
      parseHTML: element => {
        try {
          const value: unknown = JSON.parse(decodeURIComponent(element.getAttribute('data-legacy-post-block') ?? ''))
          return isLegacyEditorBlock(value) ? value : null
        } catch {
          return null
        }
      },
      renderHTML: attributes => isLegacyEditorBlock(attributes.block)
        ? { 'data-legacy-post-block': encodeURIComponent(JSON.stringify(attributes.block)) } : {},
    },
  }),
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes],
  addNodeView: () => ReactNodeViewRenderer(LegacyPostBlock),
})
