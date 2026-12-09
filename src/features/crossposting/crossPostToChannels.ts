import type { PublicationScheduleState } from '@/generated/prisma'
import { prisma } from '@/shared/lib/prisma'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { extractPhotoKeys } from '@/shared/lib/extractFirstPhoto'
import { getPostUrl } from '@/shared/lib/getPostUrl'
import { extractPostText } from './content'
import { canCrossPost } from '@/features/services/platformFields'
import { registry } from './registry'
import type { CrossPostPayload, CrossPostResult } from './types'

export async function crossPostToChannels(postId: string, slugs: string[]): Promise<CrossPostResult[]> {
  if (!slugs.length) return []

  const [socials, post] = await Promise.all([
    prisma.social.findMany({
      where: { slug: { in: slugs } },
      select: { id: true, slug: true, apiToken: true, config: true, crossPostingEnabled: true },
    }),
    prisma.post.findUnique({
      where: { id: postId, status: 'PUBLISHED' },
      select: {
        slug: true, title: true, body: true,
        tags: { select: { slug: true }, orderBy: { slug: 'asc' } },
        mediaFiles: { where: { type: 'IMAGE' }, orderBy: { id: 'asc' }, select: { key: true } },
      },
    }),
  ])
  if (!post) return []

  const photoKeys = extractPhotoKeys(post.body)
  const imageUrls = (photoKeys.length ? photoKeys : post.mediaFiles.map(file => file.key))
    .flatMap(key => {
      const isExternal = /^[a-z][a-z\d+.-]*:|^\/\//i.test(key)
      const url = isExternal ? normalizePublicLink(key) && getPostUrl(key) : getPostUrl(key)
      return url ? [url] : []
    })
  const payload: CrossPostPayload = {
    title: post.title, text: extractPostText(post.body),
    tags: post.tags.map(tag => tag.slug), imageUrls,
    postUrl: new URL(`/post/${encodeURIComponent(post.slug)}`, process.env.NEXT_PUBLIC_SITE_URL || 'https://art.ph1l74.com').href,
  }

  return Promise.all(slugs.map(async slug => {
    const where = { postId_slug: { postId, slug } }
    let claimed = false
    try {
      const social = socials.find(item => item.slug === slug)
      const key = social && { postId_socialId: { postId, socialId: social.id } }
      claimed = (await prisma.publicationDelivery.updateMany({
        where: { postId, slug, state: 'READY' },
        data: { state: 'SENDING', error: null },
      })).count > 0
      const linked = key && await prisma.socialLink.findUnique({ where: key })
      const linkedUrl = linked && normalizePublicLink(linked.url)
      if (!claimed) {
        const delivery = await prisma.publicationDelivery.findUnique({ where })
        return {
          slug, success: delivery?.state === 'SENT' || delivery?.state === 'SKIPPED',
          alreadyLinked: delivery?.state === 'SKIPPED',
          pending: delivery?.state === 'SENDING' || delivery?.state === 'READY',
          deliveryUncertain: delivery?.state === 'UNCERTAIN',
          externalUrl: linkedUrl || undefined, externalId: linked?.externalId ?? undefined,
          error: delivery?.error ?? undefined,
        }
      }

      let result: CrossPostResult
      const provider = Object.prototype.hasOwnProperty.call(registry, slug) ? registry[slug] : undefined
      if (linkedUrl || linked?.externalId) {
        result = { slug, success: true, externalUrl: linkedUrl || undefined, externalId: linked?.externalId ?? undefined, alreadyLinked: true }
      } else if (social?.apiToken && provider && canCrossPost(social)) {
        result = await provider.post(payload, {
          apiToken: social.apiToken,
          config: (social.config as Record<string, string>) ?? {},
        })
      } else {
        result = { slug, success: false, deliveryUncertain: false, error: 'Подключите площадку в настройках студии' }
      }

      const state: PublicationScheduleState = result.success
        ? result.alreadyLinked ? 'SKIPPED' : 'SENT'
        : result.deliveryUncertain === false ? 'FAILED' : 'UNCERTAIN'
      const url = result.success ? normalizePublicLink(result.externalUrl) : null
      const wasLinkedManually = await prisma.$transaction(async tx => {
        const changed = await tx.publicationDelivery.updateMany({
          where: { postId, slug, state: { in: ['SENDING', 'UNCERTAIN'] } },
          data: { state, error: result.error ?? null },
        })
        if (key && social && result.success && !result.alreadyLinked) {
          await tx.socialLink.upsert({
            where: key,
            create: { postId, socialId: social.id, url: url ?? '', externalId: result.externalId },
            update: { externalId: result.externalId, error: null },
          })
          if (url) await tx.socialLink.updateMany({ where: { postId, socialId: social.id, url: '' }, data: { url } })
        }
        return !changed.count
      })
      if (wasLinkedManually && key) {
        const manualLink = await prisma.socialLink.findUnique({ where: key })
        return {
          slug, success: true, alreadyLinked: true,
          externalUrl: normalizePublicLink(manualLink?.url) ?? undefined,
          externalId: manualLink?.externalId ?? undefined,
        }
      }
      return { ...result, externalUrl: url ?? undefined }
    } catch (error) {
      // A lost response or result write must not reopen the delivery.
      console.error('[crossPostToChannels]', slug, error)
      const message = 'Не удалось подтвердить результат. Проверьте публикации на площадке.'
      if (claimed) await prisma.publicationDelivery.updateMany({
        where: { postId, slug, state: 'SENDING' },
        data: { state: 'UNCERTAIN', error: message },
      }).catch(() => undefined)
      return { slug, success: false, deliveryUncertain: true, error: message }
    }
  }))
}
