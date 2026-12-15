import { isSpecialBlock, readPostBlocks } from '@/entities/post/specialProject'
import { isPhotoCollection } from '@/entities/post/photoCollection'

type AnyBlock = {
  type: string
  s3Key?: string
  key?: string
  photos?: { s3Key?: string; key?: string }[]
}

/** Reads images in editorial order from both saved post formats. */
export function extractPhotoKeys(body: unknown, limit = Infinity): string[] {
  if (!body || typeof body !== 'object' || limit <= 0) return []
  const blocks = readPostBlocks(body) as AnyBlock[]

  const keys: string[] = []
  for (const block of blocks) {
    if (!block) continue
    if (isSpecialBlock(block)) {
      if (block.type !== 'ranking') {
        for (const card of block.items) {
          if (card.imageKey) keys.push(card.imageKey)
          if (keys.length >= limit) return keys
        }
      }
      continue
    }
    const candidates: { s3Key?: string; key?: string }[] = isPhotoCollection(block) || (block.type === 'photoGrid' && Array.isArray(block.photos))
      ? block.photos ?? [] : [block]
    if (!['photo', 'panorama', 'image', 'photoGrid', 'photoCollection'].includes(block.type)) continue
    for (const photo of candidates) {
      const key = photo?.s3Key ?? photo?.key
      if (typeof key === 'string' && key) keys.push(key)
      if (keys.length >= limit) return keys
    }
  }
  return keys
}

export function extractFirstPhotoKey(body: unknown): string | null {
  return extractPhotoKeys(body, 1)[0] ?? null
}
