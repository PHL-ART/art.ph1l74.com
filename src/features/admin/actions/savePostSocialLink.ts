'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import type { SocialLinkPurpose } from '@/generated/prisma'

export async function savePostSocialLink(
  postId: string,
  socialId: string,
  url: string | null,
  purpose: SocialLinkPurpose | null,
): Promise<{ success: true; url: string | null } | { success: false; error: string }> {
  const session = await getServerSession(authOptions)
  if (!session) return { success: false, error: 'Требуется вход в студию' }

  if (purpose !== null && purpose !== 'ORIGINAL' && purpose !== 'ANNOUNCEMENT') {
    return { success: false, error: 'Выбери назначение ссылки' }
  }
  const normalized = typeof url === 'string' ? normalizePublicLink(url) : null
  if (url !== null && !normalized) {
    return { success: false, error: 'Введи полный адрес публикации с http:// или https://' }
  }

  try {
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { slug: true, status: true } })
    if (!post) return { success: false, error: 'Материал не найден' }

    if (normalized) {
      await prisma.$transaction(async tx => {
        const { social } = await tx.socialLink.upsert({
          where: { postId_socialId: { postId, socialId } },
          create: { postId, socialId, url: normalized, purpose },
          update: { url: normalized, purpose, error: null, externalId: null },
          select: { social: { select: { slug: true } } },
        })
        if (social.slug === 'telegram') {
          await tx.publicationSchedule.updateMany({
            where: { postId, telegram: true, state: { in: ['SENDING', 'FAILED', 'UNCERTAIN'] } },
            data: { state: 'SKIPPED', error: null },
          })
        }
      })
    } else {
      await prisma.socialLink.deleteMany({ where: { postId, socialId } })
    }

    if (post.status === 'PUBLISHED') revalidatePath(`/post/${post.slug}`)
    revalidatePath(`/admin/post/${postId}`)
    return { success: true, url: normalized }
  } catch (error) {
    console.error('[savePostSocialLink]', error)
    return { success: false, error: 'Не удалось сохранить ссылку' }
  }
}
