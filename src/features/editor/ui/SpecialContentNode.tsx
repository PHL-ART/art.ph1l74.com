'use client'

import { Node } from '@tiptap/core'
import { ScrollArea } from '@mantine/core'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { isSpecialBlock, newSpecialCard, type SpecialBlock } from '@/entities/post/specialProject'
import { SpecialCardEditor } from './SpecialCardEditor'
import { RankingEditor } from './RankingEditor'
import { specialAction } from './specialControls'
import styles from './specialCardEditor.module.css'

export type ChooseSpecialImage = (receive: (key: string) => void) => void
function SpecialBlockEditor({ node, updateAttributes, deleteNode, getPos, editor, extension }: NodeViewProps) {
  const value: unknown = node.attrs.block
  if (!isSpecialBlock(value)) return <NodeViewWrapper />
  const block = value
  const update = (value: SpecialBlock) => updateAttributes({ block: value })
  const label = { ranking: 'Список с местами', card: 'Карточка', cards: 'Ряд карточек' }[block.type]
  function moveItem(index: number, direction: -1 | 1) {
    const destination = index + direction
    if (destination < 0 || destination >= block.items.length) return
    function reordered<T>(entries: T[]) {
      const items = [...entries]
      const [moved] = items.splice(index, 1)
      items.splice(destination, 0, moved)
      return items
    }
    if (block.type !== 'ranking') update({ ...block, items: reordered(block.items) })
  }
  function chooseImage(index: number) {
    const choose = extension.options.chooseImage as ChooseSpecialImage
    choose(key => {
      const position = getPos()
      if (typeof position !== 'number' || editor.isDestroyed) return
      const current: unknown = editor.state.doc.nodeAt(position)?.attrs.block
      if (!isSpecialBlock(current) || current.type === 'ranking' || !current.items[index]) return
      update({ ...current, items: current.items.map((item, currentIndex) => currentIndex === index ? { ...item, imageKey: key } : item) })
    })
  }
  const cards = block.type === 'ranking' ? null : block.items.map((item, index) => (
    <div key={index} className="flex min-w-0 flex-col">
      <SpecialCardEditor compact={block.type === 'cards'} item={item} onChooseImage={() => chooseImage(index)}
        onChange={next => update({ ...block, items: block.items.map((entry, current) => current === index ? next : entry) })}
        onRemove={block.type === 'cards' ? () => update({ ...block, items: block.items.filter((_, current) => index !== current) }) : undefined} />
      {block.type === 'cards' && <div className="flex gap-1 pt-1">
        <button type="button" className={specialAction} aria-label={`Переместить карточку ${index + 1} левее`} disabled={index === 0}
          onClick={() => moveItem(index, -1)}>←</button>
        <button type="button" className={specialAction} aria-label={`Переместить карточку ${index + 1} правее`} disabled={index === block.items.length - 1}
          onClick={() => moveItem(index, 1)}>→</button>
      </div>}
    </div>
  ))
  return (
    <NodeViewWrapper className="my-4" contentEditable={false} role="group" aria-label={label}>
      <div className="mb-1 flex items-center justify-between gap-2 font-nav text-[11px] uppercase text-white/65">
        <span data-drag-handle className="cursor-grab" title="Перетащить блок">⠿ {label}</span>
        <button type="button" className={specialAction} onClick={deleteNode} aria-label={`Удалить блок «${label}»`}>×</button>
      </div>
      {block.type === 'ranking' ? (
        <RankingEditor items={block.items} onChange={items => update({ ...block, items })} />
      ) : (
        <>
          {block.type === 'cards' ? <>
            <ScrollArea type="auto" scrollbars="x" classNames={{ viewport: styles.cardViewport }}
              viewportProps={{ tabIndex: 0, 'aria-label': 'Порядок карточек' }}>
              <div className={styles.cardRow}>{cards}</div>
            </ScrollArea>
            <button type="button" className={specialAction}
              onClick={() => update({ ...block, items: [...block.items, newSpecialCard()] })}>Добавить карточку</button>
          </> : cards}
        </>
      )}
    </NodeViewWrapper>
  )
}

export const SpecialContentNode = Node.create<{ chooseImage: ChooseSpecialImage }>({
  name: 'specialBlock',
  group: 'block',
  atom: true,
  draggable: true,
  addOptions: () => ({ chooseImage: () => {} }),
  parseHTML: () => [{ tag: '[data-special-block]' }],
  addAttributes: () => ({
    block: {
      default: null,
      parseHTML: element => {
        try {
          const value: unknown = JSON.parse(decodeURIComponent(element.getAttribute('data-special-block') ?? ''))
          return isSpecialBlock(value) ? value : null
        } catch { return null }
      },
      renderHTML: attributes => ({ 'data-special-block': encodeURIComponent(JSON.stringify(attributes.block)) }),
    },
  }),
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes],
  addNodeView: () => ReactNodeViewRenderer(SpecialBlockEditor),
})
