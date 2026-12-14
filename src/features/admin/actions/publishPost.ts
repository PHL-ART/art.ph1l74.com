'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { crossPostToChannels } from '@/features/crossposting/crossPostToChannels'
import type { CrossPostResult } from '@/features/crossposting/types'
import { parseScheduledAt, publishOnSite, schedulePublication } from '@/features/admin/scheduling/publicationSchedule'
import { revalidatePublication } from '@/features/admin/scheduling/revalidatePublication'
import { InvalidSpecialProject } from '@/features/admin/scheduling/specialPublication'

export async function publishPost(
  postId: string,
  channels: Record<string, boolean>,
  scheduledAt?: string,
): Promise<{ success: boolean; error?: string; results?: CrossPostResult[] }> {
  const session = await getServerSession(authOptions)
  if (!session) return { success: false, error: 'Unauthorized' }

  try {
    const now = new Date()
    const slugs = Object.keys(channels).filter(slug => channels[slug] === true)
    if (scheduledAt !== undefined) {
      const date = parseScheduledAt(scheduledAt, now)
      if (!date) return { success: false, error: 'Укажи будущую дату и время публикации' }
      if (!await schedulePublication(postId, date, slugs)) {
        return { success: false, error: 'Материал уже опубликован или удалён' }
      }
      revalidatePath('/admin')
      revalidatePath(`/admin/post/${postId}`)
      return { success: true }
    }

    const post = await publishOnSite(postId, now, undefined, slugs)
    if (!post) return { success: false, error: 'Материал уже опубликован или удалён' }
    revalidatePublication(post)
    const results = await crossPostToChannels(postId, slugs).catch(error => {
      console.error('[publishPost] Cross-posting result unavailable', error)
      return slugs.map(slug => ({
        slug,
        success: false,
        deliveryUncertain: true,
        error: 'Не удалось подтвердить результат отправки',
      } satisfies CrossPostResult))
    })
    if (results.some(result => result.success)) revalidatePath(`/post/${post.slug}`)
    revalidatePath(`/admin/post/${postId}`)

    return { success: true, results }
  } catch (err) {
    if (err instanceof InvalidSpecialProject) return { success: false, error: err.message }
    console.error('[publishPost]', err)
    return { success: false, error: 'Failed to publish post' }
  }
}
