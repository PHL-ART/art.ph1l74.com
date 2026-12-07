type AnyBlock = {
  type: string
  s3Key?: string
  key?: string
  photos?: { s3Key?: string; key?: string }[]
}
type PostBody = { blocks?: AnyBlock[] } | AnyBlock[]

/** Reads images in editorial order from both saved post formats. */
export function extractPhotoKeys(body: unknown, limit = Infinity): string[] {
  if (!body || typeof body !== 'object' || limit <= 0) return []
  const raw = body as PostBody
  const blocks = Array.isArray(raw) ? raw : raw.blocks
  if (!Array.isArray(blocks)) return []

  const keys: string[] = []
  for (const block of blocks) {
    if (!block) continue
    const candidates = block.type === 'photoGrid' && Array.isArray(block.photos) ? block.photos : [block]
    if (!['photo', 'panorama', 'image', 'photoGrid'].includes(block.type)) continue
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
