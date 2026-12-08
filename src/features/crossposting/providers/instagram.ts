import { formatPostText } from '../content'
import type { CrossPostProvider, CrossPostPayload, SocialConfig, CrossPostResult } from '../types'

const GRAPH = 'https://graph.facebook.com/v24.0'

class InstagramRejection extends Error {}

async function graphPost(path: string, params: Record<string, string>): Promise<string> {
  const body = new URLSearchParams(params)
  const res = await fetch(`${GRAPH}${path}`, { method: 'POST', body, signal: AbortSignal.timeout(25_000) })
  const data = (await res.json()) as {
    id?: string
    error?: { message: string; is_transient?: boolean }
  }
  if (data.error && res.status >= 400 && res.status < 500 && !data.error.is_transient) {
    throw new InstagramRejection(`Instagram: ${data.error.message}`)
  }
  if (!res.ok || !data.id) throw new Error('Instagram не вернул ID')
  return data.id
}

async function graphGet(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(`${GRAPH}${path}`)
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(25_000) })
  const data = (await res.json()) as {
    permalink?: string
    error?: { message: string; is_transient?: boolean }
  }
  if (data.error) throw new Error(`Instagram GET ${path}: ${data.error.message}`)
  return data
}

export const instagramProvider: CrossPostProvider = {
  slug: 'instagram',
  async post(payload: CrossPostPayload, config: SocialConfig): Promise<CrossPostResult> {
    const { apiToken: token } = config
    const { instagramAccountId } = config.config as {
      instagramAccountId: string
      pageId: string
    }
    const caption = formatPostText(payload, 2200)
    let publishing = false

    try {
      let creationId: string

      if (payload.imageUrls.length <= 1) {
        const imageUrl = payload.imageUrls[0]
        if (!imageUrl) throw new Error('Instagram: no images provided')
        creationId = await graphPost(`/${instagramAccountId}/media`, {
          image_url: imageUrl,
          caption,
          access_token: token,
        })
      } else {
        // Carousel: create items then container
        const childIds: string[] = []
        for (const imageUrl of payload.imageUrls.slice(0, 10)) {
          const item = await graphPost(`/${instagramAccountId}/media`, {
            image_url: imageUrl,
            is_carousel_item: 'true',
            access_token: token,
          })
          childIds.push(item)
        }
        creationId = await graphPost(`/${instagramAccountId}/media`, {
          media_type: 'CAROUSEL',
          children: childIds.join(','),
          caption,
          access_token: token,
        })
      }

      publishing = true
      const externalId = await graphPost(`/${instagramAccountId}/media_publish`, {
        creation_id: creationId,
        access_token: token,
      })

      // Fetch permalink
      const permaData = (await graphGet(`/${externalId}`, {
        fields: 'permalink',
        access_token: token,
      }).catch(() => ({}))) as { permalink?: string }

      return {
        slug: 'instagram',
        success: true,
        externalId,
        externalUrl: permaData.permalink ?? '',
      }
    } catch (err) {
      const deliveryUncertain = publishing && !(err instanceof InstagramRejection)
      return {
        slug: 'instagram', success: false, deliveryUncertain,
        error: deliveryUncertain ? 'Instagram не подтвердил доставку' : (err as Error).message,
      }
    }
  },
}
