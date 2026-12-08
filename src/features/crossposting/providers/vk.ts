import { formatPostText } from '../content'
import type { CrossPostProvider, CrossPostPayload, SocialConfig, CrossPostResult } from '../types'

const VK_API = 'https://api.vk.com/method'
const VK_V = '5.131'

class VKRejection extends Error {}

async function vkGet(method: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(`${VK_API}/${method}`)
  Object.entries({ ...params, v: VK_V }).forEach(([k, v]) => url.searchParams.set(k, v))
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(25_000) })
  const data = (await res.json()) as {
    response?: unknown
    error?: { error_msg: string; error_code?: number }
  }
  if (data.error && res.status < 500 && data.error.error_code && data.error.error_code !== 1 && data.error.error_code !== 10) {
    throw new VKRejection(`VK ${method}: ${data.error.error_msg}`)
  }
  if (!res.ok || data.error) throw new Error(`VK ${method}: нет подтверждения`)
  return data.response
}

async function vkPost(method: string, params: Record<string, string>): Promise<unknown> {
  const body = new URLSearchParams({ ...params, v: VK_V })
  const res = await fetch(`${VK_API}/${method}`, { method: 'POST', body, signal: AbortSignal.timeout(25_000) })
  const data = (await res.json()) as {
    response?: unknown
    error?: { error_msg: string; error_code?: number }
  }
  if (data.error && res.status < 500 && data.error.error_code && data.error.error_code !== 1 && data.error.error_code !== 10) {
    throw new VKRejection(`VK ${method}: ${data.error.error_msg}`)
  }
  if (!res.ok || data.error) throw new Error(`VK ${method}: нет подтверждения`)
  return data.response
}

async function uploadPhoto(imageUrl: string, absGroupId: string, token: string): Promise<string> {
  // Get VK upload server URL
  const serverRes = (await vkGet('photos.getWallUploadServer', {
    group_id: absGroupId,
    access_token: token,
  })) as { upload_url: string }

  // Download image from S3
  const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(25_000) })
  if (!imgRes.ok) throw new Error(`Failed to download image: ${imageUrl}`)
  const imgBuffer = await imgRes.arrayBuffer()
  const filename = imageUrl.split('/').pop()?.split('?')[0] ?? 'photo.jpg'

  // Upload to VK via multipart form
  const form = new FormData()
  const contentType = imgRes.headers.get('content-type') ?? 'image/jpeg'
  form.append('photo', new Blob([imgBuffer], { type: contentType }), filename)
  const uploadRes = await fetch(serverRes.upload_url, { method: 'POST', body: form, signal: AbortSignal.timeout(25_000) })
  const uploadData = (await uploadRes.json()) as {
    photo: string
    server: number
    hash: string
  }

  // Save photo and get attachment string
  const saved = (await vkPost('photos.saveWallPhoto', {
    group_id: absGroupId,
    photo: uploadData.photo,
    server: String(uploadData.server),
    hash: uploadData.hash,
    access_token: token,
  })) as Array<{ owner_id: number; id: number }>

  return `photo${saved[0].owner_id}_${saved[0].id}`
}

export const vkProvider: CrossPostProvider = {
  slug: 'vk',
  async post(payload: CrossPostPayload, config: SocialConfig): Promise<CrossPostResult> {
    const { apiToken: token } = config
    const { groupId, groupSlug } = config.config as { groupId: string; groupSlug: string }
    // groupId is stored as "-123456"; VK upload server needs the absolute value
    let publishing = false
    try {
      if (!groupId) throw new Error('Укажите ID сообщества ВКонтакте')
      const absGroupId = groupId.replace(/^-/, '')
      const ownerId = groupId.startsWith('-') ? groupId : `-${groupId}`

      const attachments: string[] = []
      for (const imageUrl of payload.imageUrls.slice(0, 10)) {
        const attachment = await uploadPhoto(imageUrl, absGroupId, token)
        attachments.push(attachment)
      }

      const message = formatPostText(payload, 16384, groupSlug ? '@' + groupSlug : '')
      publishing = true
      const postRes = (await vkPost('wall.post', {
        owner_id: ownerId,
        from_group: '1',
        message,
        attachments: attachments.join(','),
        access_token: token,
      })) as { post_id: number }

      if (!postRes?.post_id) throw new Error('ВКонтакте не вернул ID')
      return {
        slug: 'vk',
        success: true,
        externalId: String(postRes.post_id),
        externalUrl: `https://vk.com/wall${ownerId}_${postRes.post_id}`,
      }
    } catch (err) {
      const deliveryUncertain = publishing && !(err instanceof VKRejection)
      return {
        slug: 'vk', success: false, deliveryUncertain,
        error: deliveryUncertain ? 'ВКонтакте не подтвердил доставку' : (err as Error).message,
      }
    }
  },
}
