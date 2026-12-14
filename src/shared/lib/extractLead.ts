import { readPostBlocks, readSpecialProject } from '@/entities/post/specialProject'

type BodyBlock = { type: string; html?: string; isLead?: boolean }

/**
 * Извлекает текст лида из тела поста.
 * Сначала ищет блок с isLead=true, затем первый текстовый блок.
 * Возвращает чистый текст без HTML-тегов.
 */
export function extractLead(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null

  const description = readSpecialProject(body)?.description.trim()
  if (description) return description
  const blocks = readPostBlocks(body) as (BodyBlock | null)[]

  const leadBlock = blocks.find(bl => bl?.type === 'text' && bl.isLead)
  const targetBlock = leadBlock ?? blocks.find(bl => bl?.type === 'text')

  return targetBlock?.html?.replace(/<[^>]+>/g, '') ?? null
}
