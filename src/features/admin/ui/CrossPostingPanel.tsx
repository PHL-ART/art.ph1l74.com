'use client'

import Link from 'next/link'
import { Switch } from '@mantine/core'
import type { AdminPost } from '@/features/admin/types'
import type { CrossPostResult } from '@/features/crossposting/types'
import { studioActionClass } from './DeletePostButton'
import { PostSettingsPanel, type PostPanelContext } from './PostSettingsPanel'

interface Props extends PostPanelContext {
  post: AdminPost | null
  providers: { id: string; name: string; slug: string }[]
  channels: Record<string, boolean>
  onToggle: (providerSlug: string, enabled: boolean) => void
  onPublish: () => void
  onDeleted: (id: string) => void
  onClose?: () => void
  isPublishing: boolean
  publishResults?: CrossPostResult[] | null
}

export function CrossPostingPanel({ post, providers, channels, onToggle, onPublish, isPublishing, publishResults, ...panel }: Props) {
  return <PostSettingsPanel key={post?.id} post={post} {...panel}>
    {post && post.status !== 'PUBLISHED' && <section className="grid gap-3" aria-label="Кросс-постинг">
      <h3 className="font-nav text-[11px] font-bold uppercase text-white/65">Площадки публикации</h3>
      {!providers.length && <Link href="/admin/services" className="text-sm underline">Настроить кросс-постинг</Link>}
      {providers.map(provider => (
        <Switch key={provider.id} label={provider.name} checked={channels[provider.slug] ?? false}
          onChange={event => onToggle(provider.slug, event.currentTarget.checked)} />
      ))}
      {post.scheduledAt && <p className="text-sm text-white/65">
        {new Date(post.scheduledAt).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
      </p>}
      <button type="button" onClick={onPublish} disabled={isPublishing} className={studioActionClass}>
        {isPublishing ? 'Публикация…' : 'Опубликовать сейчас'}
      </button>
    </section>}
    {publishResults?.length ? <ul className="grid gap-2 text-sm" aria-label="Результаты публикации">
      {publishResults.map(result => (
        <li key={result.slug} className={`border border-white/10 px-3 py-2 ${result.success ? 'text-green-400' : 'text-[var(--studio-action-text)]'}`}>
          {result.slug}{' · '}
          {result.success && result.externalUrl
            ? <a href={result.externalUrl} target="_blank" rel="noopener noreferrer" className="underline">{result.alreadyLinked ? 'Ссылка уже привязана' : 'Опубликовано'}</a>
            : result.success ? 'Опубликовано, ссылка недоступна'
              : result.pending ? 'Отправляется'
                : result.deliveryUncertain ? 'Требуется ручная проверка' : result.error ?? 'Ошибка публикации'}
        </li>
      ))}
    </ul> : null}
  </PostSettingsPanel>
}
