'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { savePostSocialLinks } from '@/features/admin/actions/savePostSocialLink'
import { StudioDialog, studioField, studioPrimary, studioSecondary } from '@/shared/ui/StudioDialog'

export interface SourcePlatform {
  id: string
  name: string
}

export interface PostSourceLink {
  socialId: string
  url: string
}

export function SourceLinksEditor({ postId, platforms, links, onChange }: {
  postId: string
  platforms: SourcePlatform[]
  links: PostSourceLink[]
  onChange?: () => void
}) {
  const [saved, setSaved] = useState(links)
  const [draft, setDraft] = useState<Record<string, string> | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => setSaved(links), [links])

  function show() {
    setError('')
    setDraft(Object.fromEntries(saved.map(link => [link.socialId, link.url])))
  }

  async function save() {
    if (!draft) return
    const changes = platforms.flatMap(({ id }) => {
      const current = saved.find(link => link.socialId === id)?.url ?? ''
      const value = draft[id]?.trim() ?? ''
      return current === value ? [] : [{ socialId: id, url: value || null }]
    })
    if (!changes.length) { setDraft(null); return }
    setPending(true)
    setError('')
    try {
      const result = await savePostSocialLinks(postId, changes)
      if (!result.success) { setError(result.error); return }
      setSaved(previous => [
        ...previous.filter(link => !result.links.some(change => change.socialId === link.socialId)),
        ...result.links.flatMap(link => link.url ? [{ socialId: link.socialId, url: link.url }] : []),
      ])
      setDraft(null)
      onChange?.()
    } catch {
      setError('Не удалось сохранить ссылки.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button type="button" className={studioPrimary} aria-haspopup="dialog" onClick={show}>Афтерпостинг</button>
      {draft && (
        <StudioDialog title="Афтерпостинг" busy={pending} onClose={() => setDraft(null)}>
          <form onSubmit={event => { event.preventDefault(); void save() }}>
            <fieldset disabled={pending} className="grid min-w-0 gap-2">
              {platforms.map(platform => (
                <label key={platform.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-stretch gap-2">
                  <span className={`flex min-w-0 items-center break-words border border-white/15 px-2 py-2 font-nav text-[10px] font-bold uppercase ${draft[platform.id]?.trim() ? 'bg-[var(--studio-action)]' : 'bg-[#0a0708]'}`}>
                    {platform.name}
                  </span>
                  <input aria-label={`Ссылка на публикацию в ${platform.name}`} type="url" value={draft[platform.id] ?? ''}
                    placeholder="https://…" className={studioField}
                    onChange={event => {
                      const value = event.target.value
                      setDraft(previous => ({ ...previous, [platform.id]: value }))
                    }} />
                </label>
              ))}
            </fieldset>
            {!platforms.length && <Link href="/admin/services" className="text-sm underline">Добавить сервисы</Link>}
            {error && <p role="alert" className="mt-3 text-sm text-[var(--studio-action-text)]">{error}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" disabled={pending} className={studioSecondary} onClick={() => setDraft(null)}>Отменить</button>
              <button type="submit" disabled={pending || !platforms.length} className={studioPrimary}>Сохранить</button>
            </div>
          </form>
        </StudioDialog>
      )}
    </>
  )
}
