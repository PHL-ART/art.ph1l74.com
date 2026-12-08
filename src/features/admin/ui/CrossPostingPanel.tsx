'use client'

import { DeletePostButton } from './DeletePostButton'

import Link from 'next/link'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import type { AdminPost } from '@/features/admin/types'
import type { CrossPostResult } from '@/features/crossposting/types'

const STATUS_LABEL: Record<string, string> = {
  PUBLISHED: 'опубликовано',
  SCHEDULED: 'запланировано',
  DRAFT: 'черновик',
}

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
  const isPublished = post?.status === 'PUBLISHED'
  const btnDisabled = !post || isPublished || isPublishing

  return (
    <div style={{ border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)', minHeight: 520, display: 'flex', flexDirection: 'column' }}>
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
          <div className="font-nav font-bold text-[10px] tracking-[0.1em] uppercase" style={{ color: '#ff5a4a', marginBottom: 6 }}>{post.categories.map(c => c.name).join(', ')} · {STATUS_LABEL[post.status] ?? post.status}</div>
          <div className="font-display font-bold text-[18px]" style={{ lineHeight: 1.1 }}>{post.title}</div>
          <div className="font-nav font-bold text-[11px] tracking-[0.1em] uppercase" style={{ color: 'rgba(255,255,255,0.5)', margin: '22px 0 12px' }}>
            {isPublished ? 'опубликовано в каналы' : 'платформы публикации'}
          </div>
          {!isPublished && (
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
          )}
          <div className="font-nav font-bold text-[11px] tracking-[0.1em] uppercase" style={{ color: 'rgba(255,255,255,0.5)', margin: '22px 0 10px' }}>время выхода</div>
          <div className="font-body font-light text-[15px]" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.12)', padding: '13px 15px' }}>
            <span>{post.scheduledAt ? new Date(post.scheduledAt).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '—'}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" /></svg>
          </div>
          <button onClick={onPublish} disabled={btnDisabled} className="font-nav font-bold text-[12px] tracking-[0.06em] uppercase" style={{ marginTop: 22, width: '100%', background: isPublished ? 'rgba(255,255,255,0.1)' : '#ff3b30', color: '#fff', border: 'none', padding: 14, cursor: btnDisabled ? 'not-allowed' : 'pointer', opacity: btnDisabled ? 0.6 : 1, transition: 'opacity 0.15s' }}>
            {isPublishing ? 'Публикуется...' : isPublished ? 'Уже опубликовано' : 'Опубликовать сейчас'}
          </button>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <Link href={`/admin/post/${post.id}`} className="underline">Редактировать</Link>
            <DeletePostButton postId={post.id} title={post.title} onDeleted={onDeleted} className="text-sm" />
          </div>
          {isPublished && <p className="mt-3 text-sm">Сайт · Опубликовано</p>}
          {publishResults && publishResults.length > 0 && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 7 }}>
              {publishResults.map(r => (
                <div key={r.slug} className="font-body font-light text-[13px]" style={{ color: r.success ? '#4caf50' : '#ff5a4a', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.03)', border: `1px solid ${r.success ? 'rgba(76,175,80,0.3)' : 'rgba(255,90,74,0.3)'}`, padding: '9px 12px' }}>
                  <span style={{ fontWeight: 700 }}>{r.success ? '✓' : '✗'}</span>
                  <span>
                    {r.slug}
                    {r.success && r.externalUrl
                      ? <a href={r.externalUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', marginLeft: 6 }}>{' '}— {r.alreadyLinked ? 'ссылка уже привязана' : 'опубликовано'}</a>
                      : r.success ? ' — опубликовано, ссылка недоступна' : r.pending ? ' — отправляется' : r.deliveryUncertain ? ' — требуется ручная проверка' : ` — ошибка: ${r.error}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
