'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { Prisma } from '@/generated/prisma'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { ARCHIVE_POST_LIMIT, type BulkPostEdit } from '../types'
import { revalidatePublications } from '../scheduling/revalidatePublication'

type Result = { success: true; count: number } | { success: false; error: string }

const isId = (id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= 128 && id.trim() === id
const isIdList = (ids: unknown): ids is string[] => Array.isArray(ids) && ids.length <= ARCHIVE_POST_LIMIT && ids.every(isId)

class BulkEditError extends Error {}

export async function bulkEditPublished(input: BulkPostEdit): Promise<Result> {
  if (!await getServerSession(authOptions)) return { success: false, error: 'Войдите в студию заново.' }
  if (!input || !isIdList(input.postIds) || !input.postIds.length || !isIdList(input.tagIds)
    || (input.categoryId !== null && !isId(input.categoryId)) || (!input.categoryId && !input.tagIds.length)) {
    return { success: false, error: 'Выберите материалы и укажите раздел или теги.' }
  }

  const postIds = Array.from(new Set(input.postIds))
  const tagIds = Array.from(new Set(input.tagIds))
  const categoryId = input.categoryId

  for (let retries = 2; ; retries--) {
    let updated
    try {
      updated = await prisma.$transaction(async tx => {
        const posts = await tx.post.findMany({
          where: { id: { in: postIds }, status: 'PUBLISHED' },
          select: { id: true, slug: true, categories: { select: { slug: true } } },
          orderBy: { id: 'asc' },
        })
        if (posts.length !== postIds.length) throw new BulkEditError('Некоторые материалы больше не доступны в архиве. Обновите список.')

        const category = categoryId ? await tx.category.findUnique({ where: { id: categoryId }, select: { slug: true } }) : null
        if (categoryId && !category) throw new BulkEditError('Выбранный раздел больше не существует.')
        if (tagIds.length && await tx.tag.count({ where: { id: { in: tagIds } } }) !== tagIds.length) {
          throw new BulkEditError('Один из выбранных тегов больше не существует.')
        }

        const data = {
          ...(categoryId ? { categories: { set: [{ id: categoryId }] } } : {}),
          ...(tagIds.length ? { tags: { connect: tagIds.map(id => ({ id })) } } : {}),
        }
        for (const post of posts) {
          await tx.post.update({ where: { id: post.id, status: 'PUBLISHED' }, data, select: { id: true } })
        }

        return posts.map(post => ({
          ...post,
          categories: category ? [...post.categories, category] : post.categories,
        }))
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20_000 })
    } catch (error) {
      if (error instanceof BulkEditError) return { success: false, error: error.message }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        if (retries > 0) continue
        return { success: false, error: 'Материалы одновременно изменились. Повторите сохранение.' }
      }
      console.error('[bulkEditPublished]', error)
      return { success: false, error: 'Не удалось сохранить изменения. Повторите попытку.' }
    }

    revalidatePublications(updated)
    for (const post of updated) revalidatePath(`/admin/post/${post.id}`)
    return { success: true, count: updated.length }
  }
}
