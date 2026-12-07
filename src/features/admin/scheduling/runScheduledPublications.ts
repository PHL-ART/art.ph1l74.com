import { revalidatePath } from 'next/cache'
import type { PublicationScheduleState } from '@/generated/prisma'
import { crossPostToChannels } from '@/features/crossposting/crossPostToChannels'
import { prisma } from '@/shared/lib/prisma'
import { publishOnSite } from './publicationSchedule'
import { revalidatePublication } from './revalidatePublication'

const BATCH_SIZE = 8
const STALE_SEND_MS = 5 * 60 * 1000

export async function runScheduledPublications(now = new Date()) {
  const staleSend = {
    state: 'SENDING' as const,
    updatedAt: { lt: new Date(now.getTime() - STALE_SEND_MS) },
  }
  await prisma.publicationSchedule.updateMany({
    where: {
      ...staleSend,
      post: { socialLinks: { some: { social: { slug: 'telegram' }, externalId: { not: null } } } },
    },
    data: { state: 'SENT', error: null },
  })
  await prisma.publicationSchedule.updateMany({
    where: staleSend,
    data: { state: 'UNCERTAIN', error: 'Сбой при отправке. Проверь канал Telegram.' },
  })

  const due = await prisma.publicationSchedule.findMany({
    where: { state: 'PENDING', runAt: { lte: now } },
    orderBy: [{ runAt: 'asc' }, { postId: 'asc' }],
    take: BATCH_SIZE,
    select: { postId: true, runAt: true },
  })

  let published = 0
  for (const { postId, runAt } of due) {
    if (await publishOnSite(postId, now, runAt)) published++
  }

  const ready = await prisma.publicationSchedule.findMany({
    where: { state: 'READY', post: { status: 'PUBLISHED' } },
    orderBy: [{ runAt: 'asc' }, { postId: 'asc' }],
    take: BATCH_SIZE,
    select: {
      postId: true,
      telegram: true,
      post: { select: { slug: true, categories: { select: { slug: true } } } },
    },
  })

  const deliveries = await Promise.allSettled(ready.map(async job => {
    revalidatePublication(job.post)
    if (!job.telegram) {
      await prisma.publicationSchedule.updateMany({
        where: { postId: job.postId, state: 'READY' },
        data: { state: 'DONE' },
      })
      return
    }

    const claimed = await prisma.publicationSchedule.updateMany({
      where: { postId: job.postId, state: 'READY' },
      data: { state: 'SENDING', error: null },
    })
    if (!claimed.count) return

    let state: PublicationScheduleState
    let error: string | null = null
    try {
      const [result] = await crossPostToChannels(job.postId, { telegram: true })
      if (result?.success) {
        state = result.alreadyLinked ? 'SKIPPED' : 'SENT'
      } else {
        state = result && result.deliveryUncertain !== false ? 'UNCERTAIN' : 'FAILED'
        error = result?.error ?? 'Подключи Telegram в настройках студии'
      }
    } catch (cause) {
      // The response or database write may have been lost after Telegram accepted the request.
      console.error('[runScheduledPublications] Telegram delivery', job.postId, cause)
      state = 'UNCERTAIN'
      error = 'Не удалось сохранить результат. Проверь канал Telegram.'
    }

    await prisma.publicationSchedule.updateMany({
      where: { postId: job.postId, state: 'SENDING' },
      data: { state, error },
    })
    revalidatePath(`/post/${job.post.slug}`)
  }))

  const errors = deliveries.filter(result => result.status === 'rejected')
  for (const error of errors) {
    if (error.status === 'rejected') console.error('[runScheduledPublications] Scheduled delivery', error.reason)
  }
  return { published, processed: ready.length - errors.length, errors: errors.length }
}
