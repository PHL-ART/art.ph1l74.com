import { prisma } from '@/shared/lib/prisma'

export function parseScheduledAt(value: string, now: Date): Date | null {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime()) || date <= now || date.toISOString() !== value) return null
  return date
}

export async function schedulePublication(postId: string, runAt: Date, telegram: boolean): Promise<boolean> {
  return prisma.$transaction(async tx => {
    const changed = await tx.post.updateMany({
      where: { id: postId, status: { in: ['DRAFT', 'SCHEDULED'] } },
      data: { status: 'SCHEDULED', scheduledAt: runAt },
    })
    if (!changed.count) return false

    await tx.publicationSchedule.upsert({
      where: { postId },
      create: { postId, runAt, telegram },
      update: { runAt, telegram, state: 'PENDING', error: null },
    })
    return true
  })
}

export async function cancelPublicationSchedule(postId: string): Promise<boolean> {
  return prisma.$transaction(async tx => {
    const changed = await tx.post.updateMany({
      where: { id: postId, status: 'SCHEDULED' },
      data: { status: 'DRAFT', scheduledAt: null },
    })
    if (!changed.count) return false

    await tx.publicationSchedule.deleteMany({ where: { postId, state: 'PENDING' } })
    return true
  })
}

export async function publishOnSite(postId: string, now: Date, scheduledFor?: Date) {
  return prisma.$transaction(async tx => {
    // Both scheduler and Studio first guard and lock the Post row.
    const changed = await tx.post.updateMany({
      where: {
        id: postId,
        ...(scheduledFor
          ? {
            status: 'SCHEDULED',
            scheduledAt: scheduledFor,
            publicationSchedule: { is: { state: 'PENDING', runAt: scheduledFor } },
          }
          : { status: { in: ['DRAFT', 'SCHEDULED'] } }),
      },
      data: { status: 'PUBLISHED', publishedAt: now, scheduledAt: null },
    })
    if (!changed.count) return null

    if (scheduledFor) {
      await tx.publicationSchedule.update({ where: { postId }, data: { state: 'READY' } })
    } else {
      await tx.publicationSchedule.deleteMany({ where: { postId, state: 'PENDING' } })
    }
    return tx.post.findUnique({
      where: { id: postId },
      select: { slug: true, categories: { select: { slug: true } } },
    })
  })
}
