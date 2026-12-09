'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { normalizePublicLink } from '@/shared/lib/publicLink'

export async function savePostSocialLink(
  postId: string,
  socialId: string,
  url: string | null,
): Promise<{ success: true; url: string | null } | { success: false; error: string }> {
  const result = await savePostSocialLinks(postId, [{ socialId, url }])
  return result.success ? { success: true, url: result.links[0].url } : result
}

type LinkChange = { socialId: string; url: string | null }

export async function savePostSocialLinks(
  postId: string,
  changes: LinkChange[],
): Promise<{ success: true; links: LinkChange[] } | { success: false; error: string }> {
  if (!await getServerSession(authOptions)) return { success: false, error: 'Требуется вход в студию' }
  const normalized: LinkChange[] = []
  for (const { socialId, url } of changes) {
    const value = typeof url === 'string' ? normalizePublicLink(url) : null
    if (!socialId || (url !== null && !value)) {
      return { success: false, error: 'Введите полный адрес публикации с http:// или https://.' }
    }
    normalized.push({ socialId, url: value })
  }

  try {
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { slug: true, status: true } })
    if (!post) return { success: false, error: 'Материал не найден' }

    await prisma.$transaction(async tx => {
      for (const { socialId, url } of normalized.sort((a, b) => a.socialId.localeCompare(b.socialId))) {
        if (url) {
          const social = await tx.social.findUniqueOrThrow({ where: { id: socialId }, select: { slug: true } })
          await tx.publicationDelivery.updateMany({
            where: { postId, slug: social.slug, state: { in: ['READY', 'SENDING', 'FAILED', 'UNCERTAIN'] } },
            data: { state: 'SKIPPED', error: null },
          })
          await tx.socialLink.upsert({
            where: { postId_socialId: { postId, socialId } },
            create: { postId, socialId, url },
            update: { url, error: null },
          })
        } else {
          await tx.socialLink.deleteMany({ where: { postId, socialId, externalId: null } })
          await tx.socialLink.updateMany({ where: { postId, socialId }, data: { url: '' } })
        }
      }
    })

    if (post.status === 'PUBLISHED') revalidatePath(`/post/${post.slug}`)
    revalidatePath(`/admin/post/${postId}`)
    return { success: true, links: normalized }
  } catch (error) {
    console.error('[savePostSocialLinks]', error)
    return { success: false, error: 'Не удалось сохранить ссылки' }
  }
}
