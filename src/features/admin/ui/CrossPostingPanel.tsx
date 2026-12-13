'use client'

import { DeletePostButton, studioActionClass } from './DeletePostButton'

import Link from 'next/link'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import type { AdminPost } from '@/features/admin/types'
import type { CrossPostResult } from '@/features/crossposting/types'
import { PostSettingsPanel } from './PostSettingsPanel'

function Toggle({ on, onToggle, name }: { on: boolean; onToggle: () => void; name: string }) {
  return (
    <button type="button" onClick={onToggle} role="switch" aria-checked={on} aria-label={name} style={{ border: 0, cursor: 'pointer', width: 38, height: 21, borderRadius: 999, background: on ? '#ff3b30' : 'rgba(255,255,255,0.14)', position: 'relative', flexShrink: 0 }}>
      <span style={{ position: 'absolute', top: 2, [on ? 'right' : 'left']: 2, width: 17, height: 17, borderRadius: '50%', background: on ? '#fff' : 'rgba(255,255,255,0.55)', transition: 'left 0.15s, right 0.15s' }} />
    </button>
  )
}

interface Props {
  post: AdminPost | null
  providers: { id: string; name: string; slug: string }[]
  channels: Record<string, boolean>
  onToggle: (providerSlug: string, enabled: boolean) => void
  onPublish: () => void
  onDeleted: (id: string) => void
  isPublishing: boolean
  publishResults?: CrossPostResult[] | null
}

export function CrossPostingPanel({ post, providers, channels, onToggle, onPublish, isPublishing, publishResults, onDeleted }: Props) {
  const mediaBase = useMediaBaseUrl()
  const coverSrc = post?.coverImageKey ? getMediaUrl(post.coverImageKey, mediaBase) : null
  if (post?.status === 'PUBLISHED') {
    return (
      <div data-calendar-panel>
        <PostSettingsPanel post={post} onDeleted={onDeleted} />
        <PublicationResults results={publishResults} />
      </div>
    )
  }

  return (
    <div data-calendar-panel style={{ border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)', minHeight: 520, display: 'flex', flexDirection: 'column' }}>
      <div className="font-nav font-bold text-[11px] tracking-[0.1em] uppercase" style={{ padding: '16px 18px', borderBottom: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.5)' }}>Кросс-постинг</div>
      {!post && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: '40px 26px', textAlign: 'center' }}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.6">
            <path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          <div className="font-body font-light text-[15px]" style={{ lineHeight: 1.5, color: 'rgba(255,255,255,0.5)', maxWidth: 200 }}>Выберите пост в календаре, чтобы настроить публикацию в каналы</div>
        </div>
      )}
      {post && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 18 }}>
          <div style={{ height: 140, backgroundSize: 'cover', backgroundPosition: 'center', backgroundImage: coverSrc ? `url(${coverSrc})` : undefined, background: coverSrc ? undefined : 'linear-gradient(135deg,#ff3b30,#7a1d18)', border: '1px solid rgba(255,255,255,0.14)', marginBottom: 14 }} />
          <div className="font-nav font-bold text-[10px] tracking-[0.1em] uppercase" style={{ color: '#ff5a4a', marginBottom: 6 }}>{post.categories.map(c => c.name).join(', ')}</div>
          <div className="font-display font-bold text-[18px]" style={{ lineHeight: 1.1 }}>{post.title}</div>
          <h3 className="mt-5 mb-3 font-nav text-[11px] font-bold uppercase text-white/55">Платформы публикации</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {!providers.length && <Link href="/admin/services" className="text-sm underline">Настроить площадки кросс-постинга</Link>}
              {providers.map((provider) => {
                const enabled = channels[provider.slug] ?? false
                return (
                  <div key={provider.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.12)', padding: '13px 15px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                      <span className="font-nav font-bold text-[13px] tracking-[0.04em]">{provider.name}</span>
                      <span className="font-body font-light text-[13px]" style={{ color: 'rgba(255,255,255,0.55)' }}>{provider.slug}</span>
                    </div>
                    <Toggle name={provider.name} on={enabled} onToggle={() => onToggle(provider.slug, !enabled)} />
                  </div>
                )
              })}
          </div>
          {post.scheduledAt && (
            <p className="mt-5 text-sm text-white/65">
              {new Date(post.scheduledAt).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
          <div className="mt-5 grid gap-2">
            <button type="button" onClick={onPublish} disabled={isPublishing} className={studioActionClass}>
              {isPublishing ? 'Публикация…' : 'Опубликовать сейчас'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/admin/post/${post.id}`} className={`${studioActionClass} !bg-white/10 hover:!bg-white/20`}>Редактировать</Link>
              <DeletePostButton key={post.id} postId={post.id} title={post.title} onDeleted={onDeleted} />
            </div>
          </div>
          <PublicationResults results={publishResults} />
        </div>
      )}
    </div>
  )
}

function PublicationResults({ results }: { results: Props['publishResults'] }) {
  if (!results?.length) return null
  return (
    <ul className="mt-4 grid gap-2 text-sm" aria-label="Результаты публикации">
      {results.map(result => (
        <li key={result.slug} className={`border border-white/10 px-3 py-2 ${result.success ? 'text-green-400' : 'text-red-400'}`}>
          {result.slug}{' · '}
          {result.success && result.externalUrl
            ? <a href={result.externalUrl} target="_blank" rel="noopener noreferrer" className="underline">{result.alreadyLinked ? 'Ссылка уже привязана' : 'Опубликовано'}</a>
            : result.success ? 'Опубликовано, ссылка недоступна'
              : result.pending ? 'Отправляется'
                : result.deliveryUncertain ? 'Требуется ручная проверка' : result.error ?? 'Ошибка публикации'}
        </li>
      ))}
    </ul>
  )
}
