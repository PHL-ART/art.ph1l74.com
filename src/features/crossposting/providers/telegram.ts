import type { CrossPostProvider, CrossPostPayload, SocialConfig, CrossPostResult } from '../types'

const API_BASE = 'https://api.telegram.org/bot'

interface SentMessage {
  message_id: number
  chat?: { username?: string }
}

class TelegramRejection extends Error {}

function sentResult(message: SentMessage | undefined, channelId: string): CrossPostResult {
  if (!message?.message_id) {
    return { slug: 'telegram', success: false, deliveryUncertain: true, error: 'Telegram не вернул ID сообщения' }
  }
  const username = message.chat?.username ?? (channelId.startsWith('@') ? channelId.slice(1) : '')
  return {
    slug: 'telegram',
    success: true,
    externalId: String(message.message_id),
    ...(username && { externalUrl: `https://t.me/${username}/${message.message_id}` }),
  }
}

function buildCaption(payload: CrossPostPayload): string {
  const link = `\n\n${payload.postUrl}`
  const title = Array.from(payload.title).slice(0, Math.max(0, 1024 - link.length)).join('')
  const hashtags = payload.tags.map(t => `#${t}`).join(' ')
  const remaining = Math.max(0, 1024 - Array.from(title).length - link.length - 2)
  const tags = Array.from(hashtags).slice(0, remaining).join('')
  return `${title}${link}${tags ? `\n\n${tags}` : ''}`.trim()
}

async function apiCall(
  token: string,
  method: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  const res = await fetch(`${API_BASE}${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  })
  const data = (await res.json()) as {
    ok: boolean
    result?: unknown
    description?: string
    error_code?: number
  }
  if (data.ok !== true) {
    const code = data.error_code ?? res.status
    if (data.ok === false && code >= 400 && code < 500) {
      throw new TelegramRejection(`Telegram ${method}: ${data.description ?? code}`)
    }
    throw new Error('Telegram did not confirm delivery')
  }
  return data.result
}

export const telegramProvider: CrossPostProvider = {
  slug: 'telegram',
  async post(payload: CrossPostPayload, config: SocialConfig): Promise<CrossPostResult> {
    const { apiToken: token } = config
    const channelId = config.config.channelId

    if (!token || !channelId) {
      return { slug: 'telegram', success: false, deliveryUncertain: false, error: 'Настрой токен и канал Telegram' }
    }

    try {
      const caption = buildCaption(payload)

      if (payload.imageUrls.length === 0) {
        const result = await apiCall(token, 'sendMessage', { chat_id: channelId, text: caption }) as SentMessage
        return sentResult(result, channelId)
      }

      if (payload.imageUrls.length === 1) {
        const result = (await apiCall(token, 'sendPhoto', {
          chat_id: channelId,
          photo: payload.imageUrls[0],
          caption,
        })) as SentMessage
        return sentResult(result, channelId)
      }

      // Multiple images: sendMediaGroup
      const media = payload.imageUrls.slice(0, 10).map((url, i) => ({
        type: 'photo' as const,
        media: url,
        ...(i === 0 ? { caption } : {}),
      }))
      const results = (await apiCall(token, 'sendMediaGroup', {
        chat_id: channelId,
        media,
      })) as SentMessage[]
      return sentResult(results[0], channelId)
    } catch (err) {
      if (err instanceof TelegramRejection) {
        return { slug: 'telegram', success: false, error: err.message, deliveryUncertain: false }
      }
      return { slug: 'telegram', success: false, error: 'Telegram не подтвердил доставку', deliveryUncertain: true }
    }
  },
}
