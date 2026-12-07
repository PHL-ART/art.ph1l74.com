import { prisma } from '@/shared/lib/prisma'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { extractPhotoKeys } from '@/shared/lib/extractFirstPhoto'
import { getPostUrl } from '@/shared/lib/getPostUrl'
import { registry } from './registry'
import type { CrossPostPayload, CrossPostResult } from './types'

export async function crossPostToChannels(
  postId: string,
  channels: Record<string, boolean>,
): Promise<CrossPostResult[]> {
  const enabledSlugs = Object.entries(channels)
    .filter(([, enabled]) => enabled)
    .map(([slug]) => slug)

  if (enabledSlugs.length === 0) return []

  const socials = await prisma.social.findMany({
    where: { slug: { in: enabledSlugs }, type: 'CROSS_POSTING' },
    select: { id: true, slug: true, apiToken: true, config: true },
  })

  if (socials.length === 0) return []

  // MediaFile has no `order` field — omit orderBy (verified from prisma/schema.prisma)
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      slug: true,
      title: true,
      body: true,
      tags: { select: { slug: true } },
      socialLinks: {
        where: { socialId: { in: socials.map(social => social.id) } },
        select: { socialId: true, url: true },
      },
      mediaFiles: {
        where: { type: 'IMAGE' },
        take: 10,
        select: { key: true },
      },
    },
  })

  if (!post) {
    return socials.map(s => ({ slug: s.slug, success: false, error: 'Post not found' }))
  }

  const s3Base = process.env.NEXT_PUBLIC_S3_BASE_URL?.replace(/\/+$/, '')
  const photoKeys = extractPhotoKeys(post.body, 10)
  const imageUrls = (photoKeys.length ? photoKeys : post.mediaFiles.map(file => file.key))
    .flatMap(key => {
      const isExternal = /^[a-z][a-z\d+.-]*:|^\/\//i.test(key)
      let source = key
      if (!isExternal) source = s3Base ? `${s3Base}/${key}` : getPostUrl(key)
      const url = normalizePublicLink(source)
      return url ? [url] : []
    })
  const payload: CrossPostPayload = {
    title: post.title,
    tags: post.tags.map(t => t.slug),
    imageUrls,
    postUrl: new URL(`/post/${encodeURIComponent(post.slug)}`, process.env.NEXT_PUBLIC_SITE_URL || 'https://art.ph1l74.com').href,
  }

  const settled = await Promise.allSettled(
    socials.map(social => {
      const linked = post.socialLinks.find(link => link.socialId === social.id)
      const externalUrl = linked && normalizePublicLink(linked.url)
      if (externalUrl) {
        return Promise.resolve<CrossPostResult>({ slug: social.slug, success: true, externalUrl, alreadyLinked: true })
      }

      const provider = registry[social.slug]
      if (!provider) {
        return Promise.resolve<CrossPostResult>({
          slug: social.slug,
          success: false,
          error: `No provider registered for slug: ${social.slug}`,
        })
      }
      return provider.post(payload, {
        apiToken: social.apiToken ?? '',
        config: (social.config as Record<string, string>) ?? {},
      })
    }),
  )

  const results: CrossPostResult[] = settled.map((r, i) =>
    r.status === 'fulfilled'
      ? r.value
      : {
          slug: socials[i].slug,
          success: false,
          error: String((r as PromiseRejectedResult).reason?.message ?? 'Unknown error'),
        },
  )

  // Persist results to SocialLink (upsert to support re-publishing)
  await Promise.all(
    results.map(async (result, i) => {
      if (result.alreadyLinked) return
      const url = result.success && result.externalUrl ? normalizePublicLink(result.externalUrl) : null
      const externalId = result.success ? result.externalId : undefined
      const error = result.error ?? null
      const socialId = socials[i].id
      await prisma.socialLink.upsert({
        where: { postId_socialId: { postId, socialId } },
        update: { error },
        create: {
          postId,
          socialId,
          url: url ?? '',
          externalId,
          purpose: url ? 'ANNOUNCEMENT' : null,
          error,
        },
      })
      // The author may attach a URL while the provider request is in flight.
      if (url || externalId) {
        await prisma.socialLink.updateMany({
          where: { postId, socialId, url: '' },
          data: url ? { url, externalId: externalId ?? null, purpose: 'ANNOUNCEMENT' } : { externalId },
        })
      }
    }),
  )

  return results
}
