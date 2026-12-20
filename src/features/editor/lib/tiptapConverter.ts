import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { isPhotoCollection, type PhotoCollection } from '@/entities/post/photoCollection'
import { isAudioBlock, type AudioBlock } from '@/entities/post/audioBlock'
import type { Block as PublicBlock } from '@/entities/post/types'

export type LegacyEditorBlock = Extract<PublicBlock, { type: 'photo' | 'photoGrid' | 'panorama' | 'quote' | 'embed' }>

export type Block =
  | { type: 'text'; html: string; isLead: boolean }
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'image'; key: string; alt?: string; caption?: string }
  | PhotoCollection
  | AudioBlock
  | LegacyEditorBlock

export interface TiptapTextNode {
  type: 'text'
  text: string
  marks?: { type: string; attrs?: Record<string, unknown> }[]
}

export interface TiptapNode {
  type: string
  attrs?: Record<string, unknown>
  content?: TiptapNode[]
  text?: string
  marks?: { type: string; attrs?: Record<string, unknown> }[]
}

export interface TiptapDoc {
  type: 'doc'
  content: TiptapNode[]
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function serializePhotoCollection(block: PhotoCollection): string {
  return encodeURIComponent(JSON.stringify(block))
}

export function parsePhotoCollection(element: Element): PhotoCollection | null {
  try {
    const block: unknown = JSON.parse(decodeURIComponent(element.getAttribute('data-photo-collection') ?? ''))
    return isPhotoCollection(block) ? block : null
  } catch {
    return null
  }
}

export function isLegacyEditorBlock(value: unknown): value is LegacyEditorBlock {
  if (!value || typeof value !== 'object') return false
  const block = value as Partial<LegacyEditorBlock>
  switch (block.type) {
    case 'photo':
    case 'panorama': return typeof block.s3Key === 'string'
    case 'photoGrid': return (block.columns === 2 || block.columns === 3) && Array.isArray(block.photos) &&
      block.photos.every(photo => photo && typeof photo.s3Key === 'string')
    case 'quote': return typeof block.text === 'string'
    case 'embed': return typeof block.html === 'string'
    default: return false
  }
}

function inlineNodesToHtml(nodes: TiptapNode[]): string {
  return nodes
    .map(n => {
      if (n.type === 'hardBreak') return '<br>'
      if (n.type !== 'text') return ''
      let text = escapeHtml(n.text ?? '')
      // Apply italic first, then bold — so the output is <strong><em>text</em></strong>
      if (n.marks?.some(m => m.type === 'italic')) text = `<em>${text}</em>`
      if (n.marks?.some(m => m.type === 'bold')) text = `<strong>${text}</strong>`
      if (n.marks?.some(m => m.type === 'strike')) text = `<s>${text}</s>`
      if (n.marks?.some(m => m.type === 'underline')) text = `<u>${text}</u>`
      if (n.marks?.some(m => m.type === 'code')) text = `<code>${text}</code>`
      const href = n.marks?.find(mark => mark.type === 'link')?.attrs?.href
      const url = typeof href === 'string' ? normalizePublicLink(href) : null
      if (url) text = `<a href="${escapeHtml(url)}">${text}</a>`
      return text
    })
    .join('')
}

function structuredHtml(node: TiptapNode): string {
  const children = node.content ?? []
  switch (node.type) {
    case 'paragraph': return `<p>${inlineNodesToHtml(children)}</p>`
    case 'codeBlock': return `<pre><code>${escapeHtml(children.map(child => child.text ?? '').join(''))}</code></pre>`
    case 'blockquote': return `<blockquote>${children.map(structuredHtml).join('')}</blockquote>`
    case 'listItem': return `<li>${children.map(structuredHtml).join('')}</li>`
    case 'bulletList': return `<ul>${children.map(structuredHtml).join('')}</ul>`
    case 'orderedList': {
      const start = Number(node.attrs?.start ?? 1)
      const attribute = Number.isSafeInteger(start) && start !== 1 ? ` start="${start}"` : ''
      return `<ol${attribute}>${children.map(structuredHtml).join('')}</ol>`
    }
    default: return ''
  }
}

// Security note: blocksToHtml output is fed to TipTap's setContent() (admin-only editor).
// TipTap/ProseMirror sanitises HTML through its schema before rendering.
// block.html originates from tiptapJsonToBlocks, which only builds HTML from escaped text nodes.
export function blocksToHtml(body: { blocks: Block[] }, mediaBase = ''): string {
  return body.blocks
    .map(block => {
      if (block.type === 'text') {
        if (block.isLead) {
          // Inject data-is-lead into the first opening standard HTML tag (e.g. <p>)
          return block.html.replace(/^<(\w+)/, '<$1 data-is-lead="true"')
        }
        return block.html
      }
      if (block.type === 'heading') {
        return `<h${block.level}>${escapeHtml(block.text)}</h${block.level}>`
      }
      if (block.type === 'image') {
        const src = getMediaUrl(block.key, mediaBase)
        const alt = block.alt ? ` alt="${escapeHtml(block.alt)}"` : ''
        const caption = block.caption ? ` data-caption="${escapeHtml(block.caption)}"` : ''
        return `<img src="${escapeHtml(src)}" data-key="${escapeHtml(block.key)}"${alt}${caption} />`
      }
      if (isPhotoCollection(block)) return `<div data-photo-collection="${serializePhotoCollection(block)}"></div>`
      if (isAudioBlock(block)) return `<div data-audio-block="${encodeURIComponent(JSON.stringify(block))}"></div>`
      if (isLegacyEditorBlock(block)) return `<div data-legacy-post-block="${encodeURIComponent(JSON.stringify(block))}"></div>`
      return ''
    })
    .join('')
}

export function tiptapJsonToBlocks(doc: TiptapDoc): { blocks: Block[] } {
  const blocks: Block[] = (doc.content ?? []).flatMap((node): Block[] => {
    if (node.type === 'paragraph') {
      const isLead =
        node.attrs?.['data-is-lead'] === 'true' || node.attrs?.['data-is-lead'] === true
      const inner = inlineNodesToHtml(node.content ?? [])
      return [{ type: 'text' as const, html: `<p>${inner}</p>`, isLead }]
    }
    if (node.type === 'heading') {
      const level = (node.attrs?.level as 2 | 3) ?? 2
      const text = (node.content ?? []).map(n => n.text ?? '').join('')
      return [{ type: 'heading' as const, level, text }]
    }
    if (node.type === 'image') {
      const key = (node.attrs?.['data-key'] as string) ?? ''
      const alt = node.attrs?.alt
      const caption = node.attrs?.['data-caption']
      return [{ type: 'image' as const, key,
        ...(typeof alt === 'string' && alt ? { alt } : {}),
        ...(typeof caption === 'string' && caption ? { caption } : {}),
      }]
    }
    if (node.type === 'photoCollection') return isPhotoCollection(node.attrs?.block) ? [node.attrs.block] : []
    if (node.type === 'audioBlock') {
      const block = node.attrs?.block
      if (!isAudioBlock(block)) return []
      const { type, key, title, series } = block
      return [{ type, key, title, ...(series === undefined ? {} : { series }) }]
    }
    if (node.type === 'legacyPostBlock') return isLegacyEditorBlock(node.attrs?.block) ? [node.attrs.block] : []
    const html = structuredHtml(node)
    return html ? [{ type: 'text' as const, html, isLead: false }] : []
  })
  return { blocks }
}
