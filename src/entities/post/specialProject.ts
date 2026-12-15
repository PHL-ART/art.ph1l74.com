import { normalizePublicLink } from '@/shared/lib/publicLink'
import { isPhotoCollection, type PhotoCollection } from './photoCollection'

export function normalizeSpecialCardLink(value: string) {
  const url = value.trim()
  const hasDomain = /^[^./:\\@?#\s]+(?:\.[^./:\\@?#\s]+)+(?=[:/?#]|$)/.test(url)
  return normalizePublicLink(hasDomain ? `https://${url}` : url)
}

export type RankedItem = { title: string; place?: string; value?: string }
export const specialImageRatios = ['2:3', '4:3', '1:1'] as const
export type SpecialImageRatio = (typeof specialImageRatios)[number]
export type SpecialCard = {
  title: string
  description: string
  imageKey: string
  imageRatio?: SpecialImageRatio
  taglines?: string[]
  rating: string
  links: { label: string; url: string }[]
}

export type SpecialBlock =
  | { type: 'ranking'; items: RankedItem[] }
  | { type: 'card'; items: SpecialCard[] }
  | { type: 'cards'; items: SpecialCard[] }

export type SpecialContent =
  | { type: 'text'; html: string; isLead?: boolean }
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'image'; key: string; alt?: string; caption?: string }
  | PhotoCollection
  | SpecialBlock

export type SpecialChapter = { id: string; title: string; blocks: SpecialContent[] }
export type SpecialProject = { version: 1; description: string; originalUrl: string; chapters: SpecialChapter[] }
export type EditablePostBody = { blocks: unknown[] } | SpecialProject

export function newSpecialProject(): SpecialProject {
  return { version: 1, description: '', originalUrl: '', chapters: [] }
}

export function newSpecialCard(): SpecialCard {
  return { title: '', description: '', imageKey: '', rating: '', links: [] }
}

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function strings(value: Record<string, unknown>, fields: string[]) {
  return fields.every(field => typeof value[field] === 'string')
}

function isCard(value: unknown): value is SpecialCard {
  return record(value) && strings(value, ['title', 'description', 'imageKey', 'rating']) &&
    (value.imageRatio === undefined || specialImageRatios.some(ratio => ratio === value.imageRatio)) &&
    (value.taglines === undefined || (Array.isArray(value.taglines) && value.taglines.every(tagline => typeof tagline === 'string'))) &&
    Array.isArray(value.links) && value.links.every(link => record(link) && strings(link, ['label', 'url']))
}

export function isSpecialBlock(value: unknown): value is SpecialBlock {
  if (!record(value) || !Array.isArray(value.items)) return false
  if (value.type === 'ranking') return value.items.every(item => record(item) && typeof item.title === 'string' &&
    (item.place === undefined || typeof item.place === 'string') && (item.value === undefined || typeof item.value === 'string'))
  if (value.type === 'card') return value.items.length === 1 && value.items.every(isCard)
  return value.type === 'cards' && value.items.every(isCard)
}

function isSpecialContent(value: unknown): value is SpecialContent {
  if (!record(value)) return false
  if (value.type === 'text') return typeof value.html === 'string' && (value.isLead === undefined || typeof value.isLead === 'boolean')
  if (value.type === 'heading') return (value.level === 2 || value.level === 3) && typeof value.text === 'string'
  if (value.type === 'image') return typeof value.key === 'string' &&
    (value.alt === undefined || typeof value.alt === 'string') &&
    (value.caption === undefined || typeof value.caption === 'string')
  return isPhotoCollection(value) || isSpecialBlock(value)
}

export function readSpecialProject(value: unknown): SpecialProject | null {
  if (!record(value) || value.version !== 1 || !strings(value, ['description', 'originalUrl']) ||
    !Array.isArray(value.chapters)) return null
  const ids = new Set<string>()
  for (const chapter of value.chapters) {
    if (!record(chapter) || typeof chapter.id !== 'string' || typeof chapter.title !== 'string' ||
      !/^[a-z0-9][a-z0-9-]{0,80}$/.test(chapter.id) || ids.has(chapter.id) ||
      !Array.isArray(chapter.blocks) || !chapter.blocks.every(isSpecialContent)) return null
    ids.add(chapter.id)
  }
  return value as SpecialProject
}

function blockHasContent(block: SpecialContent): boolean {
  switch (block.type) {
    case 'text': return Boolean(block.html.replace(/<[^>]*>|&nbsp;|&#160;/g, '').trim())
    case 'heading': return Boolean(block.text.trim())
    case 'image': return Boolean(block.key.trim())
    case 'photoCollection': return block.photos.length > 0
    case 'ranking': return block.items.some(item => item.title.trim())
    default: return block.items.some(item => item.title.trim() || item.imageKey.trim() || item.description.trim())
  }
}

export function specialPublicationError(title: string, value: unknown): string | null {
  const project = readSpecialProject(value)
  if (!project) return 'Не удалось прочитать структуру спецпроекта'
  if (!title.trim()) return 'Укажи название спецпроекта'
  if (!project.chapters.some(chapter => chapter.title.trim() && chapter.blocks.some(blockHasContent))) {
    return 'Добавь хотя бы одну главу с названием и содержанием'
  }
  if (project.chapters.some(chapter => !chapter.title.trim())) return 'Укажи название каждой главы'
  if (project.originalUrl.trim() && !normalizePublicLink(project.originalUrl)) return 'Проверь ссылку на оригинал'
  for (const chapter of project.chapters) {
    for (const block of chapter.blocks) {
      if ((block.type === 'card' || block.type === 'cards') &&
        block.items.some(card => card.links.some(link => link.url.trim() && !normalizeSpecialCardLink(link.url)))) {
        return 'Проверь ссылки в карточках'
      }
    }
  }
  return null
}

export function readPostBlocks(body: unknown): unknown[] {
  const special = readSpecialProject(body)
  if (special) return special.chapters.flatMap(chapter => chapter.blocks)
  if (Array.isArray(body)) return body
  return record(body) && Array.isArray(body.blocks) ? body.blocks : []
}
