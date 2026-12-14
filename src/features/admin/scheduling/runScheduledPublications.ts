import { revalidatePath } from 'next/cache'
import { crossPostToChannels } from '@/features/crossposting/crossPostToChannels'
import { prisma } from '@/shared/lib/prisma'
import { publishOnSite } from './publicationSchedule'
import { revalidatePublication } from './revalidatePublication'
import { InvalidSpecialProject } from './specialPublication'

const BATCH_SIZE = 8
const STALE_SEND_MS = 5 * 60 * 1000

export async function runScheduledPublications(now = new Date()) {
  await prisma.publicationDelivery.updateMany({
    where: { state: 'SENDING', updatedAt: { lt: new Date(now.getTime() - STALE_SEND_MS) } },
    data: { state: 'UNCERTAIN', error: 'Сбой при отправке. Проверьте публикации на площадке.' },
  })

  const due = await prisma.publicationSchedule.findMany({
    where: { state: 'PENDING', runAt: { lte: now }, post: { status: 'SCHEDULED' } },
    orderBy: [{ runAt: 'asc' }, { postId: 'asc' }],
    take: BATCH_SIZE,
    select: { postId: true, runAt: true },
  })

  let published = 0
  for (const { postId, runAt } of due) {
    try {
      if (await publishOnSite(postId, now, runAt)) published++
    } catch (error) {
      if (!(error instanceof InvalidSpecialProject)) throw error
      await prisma.publicationSchedule.updateMany({
        where: { postId, runAt, state: 'PENDING' },
        data: { state: 'FAILED', error: error.message },
      })
      revalidatePath(`/admin/post/${postId}`)
    }
  }

  // Keep invalidation recoverable even for a site-only publication.
  const publishedSchedules = await prisma.publicationSchedule.findMany({
    where: { state: 'READY', post: { status: 'PUBLISHED' } },
    orderBy: [{ runAt: 'asc' }, { postId: 'asc' }],
    take: BATCH_SIZE,
    select: { postId: true, post: { select: { slug: true, categories: { select: { slug: true } } } } },
  })
  for (const { postId, post } of publishedSchedules) {
    revalidatePublication(post)
    revalidatePath(`/admin/post/${postId}`)
    await prisma.publicationSchedule.updateMany({
      where: { postId, state: 'READY' }, data: { state: 'DONE' },
    })
  }

  const ready = await prisma.publicationDelivery.findMany({
    where: { state: 'READY', post: { status: 'PUBLISHED' } },
    orderBy: [{ updatedAt: 'asc' }, { postId: 'asc' }, { slug: 'asc' }],
    take: BATCH_SIZE,
    select: { postId: true, slug: true, post: { select: { slug: true } } },
  })

  const byPost = new Map<string, { slug: string; channels: string[] }>()
  for (const delivery of ready) {
    const job = byPost.get(delivery.postId) ?? { slug: delivery.post.slug, channels: [] }
    job.channels.push(delivery.slug)
    byPost.set(delivery.postId, job)
  }
  const deliveries = await Promise.allSettled(Array.from(byPost).map(async ([postId, job]) => {
    await crossPostToChannels(postId, job.channels)
    revalidatePath(`/post/${job.slug}`)
    revalidatePath(`/admin/post/${postId}`)
    return job.channels.length
  }))
  const processed = deliveries.reduce((count, result) => count + (result.status === 'fulfilled' ? result.value : 0), 0)
  const errors = deliveries.filter(result => result.status === 'rejected')
  for (const error of errors) console.error('[runScheduledPublications] Scheduled delivery', error.reason)
  return { published, processed, errors: errors.length }
}
