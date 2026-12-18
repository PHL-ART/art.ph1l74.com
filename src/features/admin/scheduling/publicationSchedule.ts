import { prisma } from '@/shared/lib/prisma'
import { assertPublishableSpecial } from './specialPublication'

export function parseScheduledAt(value: string, now: Date): Date | null {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime()) || date <= now || date.toISOString() !== value) return null
  return date
}

export async function schedulePublication(postId: string, runAt: Date, channels: string[]): Promise<boolean> {
  return prisma.$transaction(async tx => {
    const changed = await tx.post.updateMany({
      where: { id: postId, status: { in: ['DRAFT', 'SCHEDULED'] } },
      data: { status: 'SCHEDULED', scheduledAt: runAt },
    })
    if (!changed.count) return false
    await assertPublishableSpecial(tx, postId)

    await tx.publicationSchedule.upsert({
      where: { postId },
      create: { postId, runAt, channels },
      update: { runAt, channels, state: 'PENDING', error: null },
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

export async function publishOnSite(postId: string, now: Date, scheduledFor?: Date, immediateChannels: string[] = []) {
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
      data: { status: 'PUBLISHED', scheduledAt: null },
    })
    if (!changed.count) return null
    // Imported specials can already have an editorial publication date.
    await tx.post.updateMany({
      where: { id: postId, OR: [{ format: 'ARTICLE' }, { publishedAt: null }] },
      data: { publishedAt: now },
    })
    await assertPublishableSpecial(tx, postId)

    let channels = immediateChannels
    if (scheduledFor) {
      const schedule = await tx.publicationSchedule.update({ where: { postId }, data: { state: 'READY' } })
      channels = schedule.channels
    } else {
      await tx.publicationSchedule.deleteMany({ where: { postId, state: 'PENDING' } })
    }
    if (channels.length) {
      await tx.publicationDelivery.createMany({ data: channels.map(slug => ({ postId, slug })), skipDuplicates: true })
    }
    return tx.post.findUnique({
      where: { id: postId },
      select: { slug: true, categories: { select: { slug: true } } },
    })
  })
}
