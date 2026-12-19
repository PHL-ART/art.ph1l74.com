import { isSpecialBlock, type SpecialContent } from '@/entities/post/specialProject'
import { blocksToHtml, isLegacyEditorBlock, tiptapJsonToBlocks, type Block, type TiptapDoc } from './tiptapConverter'

export function specialBlocksToHtml(blocks: SpecialContent[], mediaBase: string): string {
  return blocks.map(block => {
    if (isSpecialBlock(block)) {
      const data = encodeURIComponent(JSON.stringify(block)).replace(/'/g, '%27')
      return `<div data-special-block="${data}"></div>`
    }
    const editable = block.type === 'text' ? { ...block, isLead: Boolean(block.isLead) } : block
    return blocksToHtml({ blocks: [editable] }, mediaBase)
  }).join('')
}

export function tiptapToSpecialBlocks(doc: TiptapDoc): SpecialContent[] {
  return (doc.content ?? []).flatMap((node): SpecialContent[] => {
    if (node.type === 'specialBlock') return isSpecialBlock(node.attrs?.block) ? [node.attrs.block] : []
    const editable = node.type === 'heading' && node.attrs?.level !== 2 && node.attrs?.level !== 3
      ? { ...node, attrs: { ...node.attrs, level: 3 } }
      : node
    return tiptapJsonToBlocks({ type: 'doc', content: [editable] }).blocks.filter(
      (block): block is Extract<Block, SpecialContent> => block.type !== 'audio' && !isLegacyEditorBlock(block),
    )
  })
}
