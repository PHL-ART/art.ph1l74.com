'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'

interface DraftData {
  title?: string
  slug?: string
  body?: { blocks: unknown[] }
  categoryIds?: string[]
  tagIds?: string[]
  coverImageKey?: string | null
  isFeatured?: boolean
}

export async function saveDraft(
  postId: string,
  data: DraftData,
): Promise<{ success: boolean; error?: string }> {
  const session = await getServerSession(authOptions)
  if (!session) return { success: false, error: 'Unauthorized' }

  try {
    return await prisma.$transaction(async tx => {
      // Take the same Post row lock as publication before changing relations or content.
      const editable = await tx.post.updateMany({
        where: { id: postId, status: { not: 'PUBLISHED' } },
        data: { updatedAt: new Date() },
      })
      if (!editable.count) return { success: false, error: 'Материал уже опубликован или удалён' }

      if (data.isFeatured === true) {
        await tx.post.updateMany({
          where: { id: { not: postId }, isFeatured: true },
          data: { isFeatured: false },
        })
      }

      await tx.post.update({
        where: { id: postId },
        data: {
          ...(data.title !== undefined && { title: data.title }),
          ...(data.slug !== undefined && { slug: data.slug }),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ...(data.body !== undefined && { body: data.body as any }),
          ...(data.coverImageKey !== undefined && { coverImageKey: data.coverImageKey }),
          ...(data.isFeatured !== undefined && { isFeatured: data.isFeatured }),
          ...(data.categoryIds !== undefined && {
            categories: { set: data.categoryIds.map(id => ({ id })) },
          }),
          ...(data.tagIds !== undefined && {
            tags: { set: data.tagIds.map(id => ({ id })) },
          }),
        },
      })
      return { success: true }
    })
  } catch (err) {
    console.error('[saveDraft]', err)
    return { success: false, error: 'Failed to save draft' }
  }
}
