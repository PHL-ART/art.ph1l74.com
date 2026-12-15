'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { revalidatePublication } from '../scheduling/revalidatePublication'

export async function updatePostTags(postId: string, ids: string[]) {
  if (!await getServerSession(authOptions)) return { success: false as const, error: 'Войдите в студию заново.' }
  if (!postId || !Array.isArray(ids) || ids.some(id => typeof id !== 'string' || !id)) {
    return { success: false as const, error: 'Проверьте выбранные теги.' }
  }
  try {
    const tagIds = Array.from(new Set(ids))
    const post = await prisma.$transaction(async tx => {
      const updated = await tx.post.update({
        where: { id: postId },
        data: { tags: { set: tagIds.map(id => ({ id })) } },
        select: {
          status: true, slug: true, categories: { select: { slug: true } },
          tags: { select: { id: true, name: true }, orderBy: { name: 'asc' } },
        },
      })
      // Если тег исчез между открытием формы и сохранением, откатываем всю замену.
      if (updated.tags.length !== tagIds.length) throw new Error('В каталоге отсутствует выбранный тег.')
      return updated
    })
    if (post.status === 'PUBLISHED') revalidatePublication(post)
    revalidatePath(`/admin/post/${postId}`)
    return { success: true as const, tags: post.tags }
  } catch (error) {
    console.error('[updatePostTags]', error)
    return { success: false as const, error: 'Не удалось сохранить теги. Проверьте, что материал и теги ещё доступны.' }
  }
}
