'use client'

import { useState } from 'react'
import { ScrollArea } from '@mantine/core'
import { Node } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { isPhotoCollection, photoCollectionLabels, type PhotoCollection } from '@/entities/post/photoCollection'
import { PhotoCollectionView } from '@/entities/post/ui/BlockRenderer/PhotoCollectionView'
import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { parsePhotoCollection, serializePhotoCollection } from '../lib/tiptapConverter'
import { ImagePickerModal } from './ImagePickerModal'
import { SortableGrip, useSortableRows } from './SortableGrip'
import { specialAction } from './specialControls'
import styles from './photoCollectionEditor.module.css'

function CollectionEditor({ block, onChange, onDelete }: {
  block: PhotoCollection
  onChange: (value: PhotoCollection) => void
  onDelete: () => void
}) {
  const mediaBase = useMediaBaseUrl()
  const [pickedKeys, setPickedKeys] = useState<string[] | null>(null)
  const { list, dropIndex, grip } = useSortableRows<HTMLOListElement>((from, to) => {
    const photos = [...block.photos]
    const [photo] = photos.splice(from, 1)
    photos.splice(to, 0, photo)
    onChange({ ...block, photos })
  }, true)
  const label = photoCollectionLabels[block.layout]
  const photos = block.photos.flatMap(photo => {
    const src = normalizePublicLink(getMediaUrl(photo.key, mediaBase))
    return src ? [{ src, caption: photo.caption, optimized: false }] : []
  })

  return (
    <NodeViewWrapper className={`my-4 ${styles.node}`} contentEditable={false} role="group" aria-label={label}>
      <div className="mb-1 flex items-center justify-between gap-2 font-nav text-[11px] uppercase text-white/65">
        <span data-drag-handle className="cursor-grab" title="Перетащить блок">⠿ {label}</span>
        <button type="button" className={specialAction} onClick={onDelete} aria-label={`Удалить блок «${label}»`}>×</button>
      </div>
      <div className={styles.layout}>
        <div className={styles.preview}>
          <PhotoCollectionView photos={photos} layout={block.layout} title={block.title} autoplay={false} />
        </div>
        <div className={`${styles.inspector} space-y-3 border border-white/10 bg-[#181415] p-3`}>
          {block.layout !== 'grid' && <label className="block text-xs text-white/75">
            {block.layout === 'carousel' ? 'Название карусели' : 'Название галереи'}
            <input value={block.title ?? ''} placeholder="Необязательно"
              onChange={event => onChange({ ...block, title: event.target.value })}
              className="mt-1 min-h-11 w-full border border-white/15 bg-transparent px-2 text-sm text-white" />
          </label>}
          <button type="button" className={`${specialAction} min-h-11 w-full border border-white/15`}
            onClick={() => setPickedKeys(block.photos.map(photo => photo.key))}>Выбрать в медиатеке</button>
          <ScrollArea.Autosize mah={340} type="auto" scrollbars="y" offsetScrollbars="present">
          <ol ref={list} className={styles.rows} aria-label="Порядок фотографий">
            {block.photos.map((photo, index) => {
              const src = normalizePublicLink(getMediaUrl(photo.key, mediaBase))
              return (
                <li key={`${photo.key}-${block.photos.slice(0, index).filter(item => item.key === photo.key).length}`}
                  className={`flex min-h-11 items-center gap-1 border-t border-white/10 transition-colors ${dropIndex === index ? 'bg-[var(--studio-action-muted)]' : ''}`}>
                  <SortableGrip label={`Переместить фотографию ${index + 1}`} events={grip(index)} />
                  {src && (
                    // eslint-disable-next-line @next/next/no-img-element -- A fixed studio thumbnail.
                    <img src={src} alt="" className={styles.thumbnail} loading="lazy" decoding="async" draggable={false} />
                  )}
                  <span className="text-xs tabular-nums text-white/75">{index + 1}</span>
                  <button type="button" className={`${specialAction} ml-auto min-h-11 min-w-9 disabled:opacity-30`}
                    aria-label={`Убрать фотографию ${index + 1}`} disabled={block.photos.length < 2}
                    onClick={() => onChange({ ...block, photos: block.photos.filter((_, position) => position !== index) })}>×</button>
                </li>
              )
            })}
          </ol>
          </ScrollArea.Autosize>
        </div>
      </div>
      {pickedKeys && <ImagePickerModal open libraryOnly initialKeys={pickedKeys} onClose={() => setPickedKeys(null)}
        onInsert={items => {
          const previous = new Map(block.photos.map(photo => [photo.key, photo]))
          onChange({ ...block, photos: items.map(({ key }) => previous.get(key) ?? { key }) })
        }} />}
    </NodeViewWrapper>
  )
}

function CollectionNodeView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const block: unknown = node.attrs.block
  if (!isPhotoCollection(block)) return <NodeViewWrapper />
  return <CollectionEditor block={block} onChange={value => updateAttributes({ block: value })} onDelete={deleteNode} />
}

export const PhotoCollectionNode = Node.create({
  name: 'photoCollection',
  group: 'block',
  atom: true,
  draggable: true,
  parseHTML: () => [{ tag: '[data-photo-collection]' }],
  addAttributes: () => ({
    block: {
      default: null,
      parseHTML: parsePhotoCollection,
      renderHTML: attributes => isPhotoCollection(attributes.block)
        ? { 'data-photo-collection': serializePhotoCollection(attributes.block) } : {},
    },
  }),
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes],
  addNodeView: () => ReactNodeViewRenderer(CollectionNodeView),
})
