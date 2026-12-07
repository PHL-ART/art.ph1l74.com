'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { cancelPublicationSchedule } from '@/features/admin/scheduling/publicationSchedule'

export async function cancelScheduledPost(postId: string) {
  if (!await getServerSession(authOptions)) return { success: false, error: 'Требуется вход в студию' }
  try {
    if (!await cancelPublicationSchedule(postId)) {
      return { success: false, error: 'Расписание уже снято или материал опубликован' }
    }
    revalidatePath('/admin')
    revalidatePath(`/admin/post/${postId}`)
    return { success: true }
  } catch (error) {
    console.error('[cancelScheduledPost]', error)
    return { success: false, error: 'Не удалось снять публикацию с расписания' }
  }
}

export async function retryScheduledTelegram(postId: string) {
  if (!await getServerSession(authOptions)) return { success: false, error: 'Требуется вход в студию' }
  try {
    const changed = await prisma.publicationSchedule.updateMany({
      where: { postId, telegram: true, state: 'FAILED', post: { status: 'PUBLISHED' } },
      data: { state: 'READY', error: null },
    })
    if (!changed.count) return { success: false, error: 'Этот результат нельзя повторить автоматически' }
    revalidatePath(`/admin/post/${postId}`)
    return { success: true }
  } catch (error) {
    console.error('[retryScheduledTelegram]', error)
    return { success: false, error: 'Не удалось запланировать повторную отправку' }
  }
}
