import type { CrossPostProvider } from '../types'
import { formatPostText } from '../content'

const THREADS = 'https://graph.threads.com/v1.0'
class ThreadsRejection extends Error {}

async function threadsPost(path: string, params: Record<string, string>): Promise<string> {
  const res = await fetch(`${THREADS}${path}`, {
    method: 'POST', body: new URLSearchParams(params), signal: AbortSignal.timeout(25_000),
  })
  const data = await res.json() as { id?: string; error?: { message: string; is_transient?: boolean } }
  if (data.error && res.status >= 400 && res.status < 500 && !data.error.is_transient) {
    throw new ThreadsRejection(`Threads: ${data.error.message}`)
  }
  if (!res.ok || !data.id) throw new Error('Threads не вернул ID')
  return data.id
}

export const threadsProvider: CrossPostProvider = {
  slug: 'threads',
  async post(payload, { apiToken, config }) {
    const { threadsUserId } = config
    const text = formatPostText(payload, 500)
    let publishing = false
    try {
      if (!threadsUserId) throw new Error('Укажите ID аккаунта Threads')
      const path = `/${threadsUserId}/threads`
      const access = { access_token: apiToken }
      const images = payload.imageUrls.slice(0, 10)
      let media: Record<string, string>
      if (images.length > 1) {
        const children = []
        for (const image_url of images) {
          children.push(await threadsPost(path, { ...access, media_type: 'IMAGE', image_url, is_carousel_item: 'true' }))
        }
        media = { media_type: 'CAROUSEL', children: children.join(',') }
      } else {
        media = images.length ? { media_type: 'IMAGE', image_url: images[0] } : { media_type: 'TEXT' }
      }

      const creation_id = await threadsPost(path, { ...access, ...media, text })
      publishing = true
      const externalId = await threadsPost(`${path}_publish`, { ...access, creation_id })
      // A lookup failure leaves the successful publication and its receipt intact.
      const externalUrl = await fetch(
        `${THREADS}/${externalId}?${new URLSearchParams({ ...access, fields: 'permalink' })}`,
        { signal: AbortSignal.timeout(25_000) },
      ).then(async res => res.ok ? (await res.json() as { permalink?: string }).permalink : undefined)
        .catch(() => undefined)
      return { slug: 'threads', success: true, externalId, externalUrl }
    } catch (error) {
      const deliveryUncertain = publishing && !(error instanceof ThreadsRejection)
      return {
        slug: 'threads', success: false, deliveryUncertain,
        error: deliveryUncertain ? 'Threads не подтвердил доставку' : (error as Error).message,
      }
    }
  },
}
