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
  if (!await getServerSession(authOptions)) return { success: false, error: 'Требуется вход в студию' }
  const normalized = typeof url === 'string' ? normalizePublicLink(url) : null
  if (url !== null && !normalized) {
    return { success: false, error: 'Введи полный адрес публикации с http:// или https://' }
  }

  try {
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { slug: true, status: true } })
    if (!post) return { success: false, error: 'Материал не найден' }

    await prisma.$transaction(async tx => {
      if (normalized) {
        const social = await tx.social.findUniqueOrThrow({ where: { id: socialId }, select: { slug: true } })
        await tx.publicationDelivery.updateMany({
          where: { postId, slug: social.slug, state: { in: ['READY', 'SENDING', 'FAILED', 'UNCERTAIN'] } },
          data: { state: 'SKIPPED', error: null },
        })
        await tx.socialLink.upsert({
          where: { postId_socialId: { postId, socialId } },
          create: { postId, socialId, url: normalized },
          update: { url: normalized, error: null },
        })
      } else {
        await tx.socialLink.deleteMany({ where: { postId, socialId, externalId: null } })
        await tx.socialLink.updateMany({ where: { postId, socialId }, data: { url: '' } })
      }
    })

    if (post.status === 'PUBLISHED') revalidatePath(`/post/${post.slug}`)
    revalidatePath(`/admin/post/${postId}`)
    return { success: true, url: normalized }
  } catch (error) {
    console.error('[savePostSocialLink]', error)
    return { success: false, error: 'Не удалось сохранить ссылку' }
  }
}
