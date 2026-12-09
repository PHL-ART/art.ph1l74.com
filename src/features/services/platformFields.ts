type PlatformField = { key: string; label: string; placeholder?: string; optional?: boolean }

const fields: Record<string, PlatformField[]> = {
  telegram: [{ key: 'channelId', label: 'Канал Telegram', placeholder: '@channel или -100…' }],
  vk: [
    { key: 'groupId', label: 'ID сообщества', placeholder: '123456' },
    { key: 'groupSlug', label: 'Короткий адрес сообщества', optional: true },
  ],
  instagram: [{ key: 'instagramAccountId', label: 'ID аккаунта Instagram' }],
  threads: [{ key: 'threadsUserId', label: 'ID пользователя Threads' }],
}

export function platformFields(slug: string): PlatformField[] | undefined {
  return Object.prototype.hasOwnProperty.call(fields, slug) ? fields[slug] : undefined
}

export function canCrossPost(service: { slug: string; crossPostingEnabled: boolean; apiToken: string | null; config: unknown }) {
  const values = service.config as Record<string, unknown> | null
  return Boolean(service.crossPostingEnabled && service.apiToken?.trim() &&
    platformFields(service.slug)?.every(field => {
      const value = values?.[field.key]
      return field.optional || (typeof value === 'string' && Boolean(value.trim()))
    }))
}
