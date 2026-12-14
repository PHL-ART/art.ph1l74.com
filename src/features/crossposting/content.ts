import DOMPurify from 'isomorphic-dompurify'
import type { CrossPostPayload } from './types'
import { isSpecialBlock, readPostBlocks, readSpecialProject } from '@/entities/post/specialProject'

export function extractPostText(body: unknown): string {
  const special = readSpecialProject(body)
  const description = special?.description.trim() ?? ''
  function blockText(value: unknown): string[] {
    if (isSpecialBlock(value)) {
      if (value.type === 'ranking') return value.items.filter(item => item.title.trim()).map((item, index) =>
        `${index + 1}. ${item.title}`)
      return value.items.map(card => [card.title, card.description, card.rating].filter(Boolean).join(' — '))
    }
    const block = value as { type?: string; html?: string; text?: string } | null
    if (special && block?.type === 'heading' && typeof block.text === 'string') return [block.text]
    if (block?.type !== 'text' || typeof block.html !== 'string') return []
    const html = block.html.replace(/<br\b[^>]*>|<\/(?:p|div|li|h[1-6]|blockquote|pre)>/gi, '$&\n')
    const fragment = DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true })
    return [fragment.textContent?.replace(/[\t\u00a0 ]+/g, ' ').replace(/ *\n */g, '\n').trim() ?? '']
  }
  const sections = special
    ? special.chapters.flatMap(chapter => [chapter.title, ...chapter.blocks.flatMap(blockText)])
    : readPostBlocks(body).flatMap(blockText)
  return [description, ...sections].filter(Boolean).join('\n\n')
}

export function formatPostText(payload: CrossPostPayload, limit: number, tagSuffix = ''): string {
  const nonTagCharacters = new RegExp('[^\\p{L}\\p{M}\\p{N}_]+', 'gu')
  const hashtags = payload.tags
    .map(tag => tag.replace(nonTagCharacters, '_').replace(/^_+|_+$/g, ''))
    .filter(Boolean)
    .map(tag => `#${tag}${tagSuffix}`)

  const intro = [payload.title, payload.text].filter(Boolean).join('\n\n')
  const articleLink = `\n\n${payload.postUrl}`
  const length = (value: string) => Array.from(value).length
  const link = length(articleLink) < limit ? articleLink : ''
  const tags: string[] = []
  let remaining = limit - length(link)
  let tagBudget = Math.floor(remaining / 4)
  for (const tag of hashtags) {
    const cost = length(tag) + (tags.length ? 1 : 2)
    if (cost > tagBudget) continue
    tagBudget -= cost
    tags.push(tag)
    remaining -= cost
  }
  const clipped = length(intro) <= remaining
    ? intro
    : Array.from(intro).slice(0, Math.max(0, remaining - 1)).join('').trimEnd() + '…'
  return `${clipped}${link}${tags.length ? `\n\n${tags.join(' ')}` : ''}`.trim()
}
