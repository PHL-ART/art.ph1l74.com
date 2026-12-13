import { normalizePublicLink } from '@/shared/lib/publicLink'
import type { AdminPost } from '../types'

export function getPostPlatforms(post: AdminPost) {
  return (post.socialLinks ?? []).flatMap(link => {
    const url = normalizePublicLink(link.url)
    return url ? [{ ...link, url }] : []
  })
}
