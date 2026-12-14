'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import type { EditablePostBody } from '@/entities/post/specialProject'
import type { Prisma } from '@/generated/prisma'
import { specialPostMedia } from './specialPostData'
import { InvalidSpecialProject } from '@/features/admin/scheduling/specialPublication'

interface PostData {
  title?: string
  slug?: string
  body?: EditablePostBody
  coverImageKey?: string | null
  categoryIds?: string[]
  tagIds?: string[]
  isFeatured?: boolean
}

export async function updatePublished(
  postId: string,
  data: PostData,
): Promise<{ success: boolean; error?: string }> {
  const session = await getServerSession(authOptions)
  if (!session) return { success: false, error: 'Unauthorized' }

  try {
    const existing = await prisma.$transaction(async tx => {
      const editable = await tx.post.updateMany({
        where: { id: postId, status: 'PUBLISHED' },
        data: { updatedAt: new Date() },
      })
      if (!editable.count) return null
      const stored = await tx.post.findUniqueOrThrow({ where: { id: postId } })
      const mediaFiles = await specialPostMedia(tx, stored, data)

      if (data.isFeatured === true) await tx.post.updateMany({
        where: { id: { not: postId }, isFeatured: true },
        data: { isFeatured: false },
      })
      await tx.post.update({
        where: { id: postId },
        data: {
          ...(data.title !== undefined && { title: data.title }),
          ...(data.slug !== undefined && { slug: data.slug }),
          ...(data.body !== undefined && { body: data.body as Prisma.InputJsonValue }),
          ...(data.coverImageKey !== undefined && { coverImageKey: data.coverImageKey }),
          ...(mediaFiles && { mediaFiles }),
          ...(data.isFeatured !== undefined && { isFeatured: data.isFeatured }),
          ...(data.categoryIds !== undefined && {
            categories: { set: data.categoryIds.map(id => ({ id })) },
          }),
          ...(data.tagIds !== undefined && {
            tags: { set: data.tagIds.map(id => ({ id })) },
          }),
        },
      })
      return stored
    })
    if (!existing) return { success: false, error: 'Published post not found' }

    revalidatePath('/')
    revalidatePath(`/post/${existing.slug}`)
    if (data.slug && data.slug !== existing.slug) revalidatePath(`/post/${data.slug}`)

    return { success: true }
  } catch (err) {
    if (err instanceof InvalidSpecialProject) return { success: false, error: err.message }
    console.error('[updatePublished]', err)
    return { success: false, error: 'Failed to update post' }
  }
}
