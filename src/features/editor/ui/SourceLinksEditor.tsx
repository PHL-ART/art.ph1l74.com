'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { savePostSocialLink } from '@/features/admin/actions/savePostSocialLink'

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
  const [selected, setSelected] = useState<SourcePlatform | null>(null)
  const [saved, setSaved] = useState(links)
  const statusId = useId()
  useEffect(() => setSaved(links), [links])

  function linkedUrl(id: string) {
    return saved.find(link => link.socialId === id)?.url ?? ''
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-nav text-[10px] font-bold uppercase tracking-widest text-white/60">Афтер-постинг</h2>
      {platforms.length ? (
        <div className="flex flex-wrap gap-2">
          <span id={`${statusId}-linked`} className="sr-only">Ссылка привязана</span>
          <span id={`${statusId}-empty`} className="sr-only">Ссылка отсутствует</span>
          {platforms.map(platform => {
            const linked = Boolean(linkedUrl(platform.id))
            return (
              <button key={platform.id} type="button" aria-haspopup="dialog"
                aria-describedby={`${statusId}-${linked ? 'linked' : 'empty'}`}
                className={`min-h-10 border border-white/15 px-3 font-nav text-[10px] font-bold uppercase tracking-wider text-white hover:border-white/50 ${linked ? 'bg-[#353133]' : 'bg-[#0a0708]'}`}
                onClick={() => setSelected(platform)}>
                {platform.name}
              </button>
            )
          })}
        </div>
      ) : (
        <Link href="/admin/services" className="text-sm text-white/65 underline underline-offset-4">
          Настроить площадки для афтер-постинга
        </Link>
      )}
      {selected && (
        <LinkDialog key={selected.id} postId={postId} platform={selected} initialUrl={linkedUrl(selected.id)}
          onCancel={() => setSelected(null)}
          onSaved={url => {
            setSaved(previous => [
              ...previous.filter(link => link.socialId !== selected.id),
              ...(url ? [{ socialId: selected.id, url }] : []),
            ])
            setSelected(null)
            onChange?.()
          }} />
      )}
    </section>
  )
}

function LinkDialog({ postId, platform, initialUrl, onCancel, onSaved }: {
  postId: string
  platform: SourcePlatform
  initialUrl: string
  onCancel: () => void
  onSaved: (url: string | null) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [url, setUrl] = useState(initialUrl)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const filled = Boolean(url.trim())

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    return () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [])

  async function save() {
    setPending(true)
    setError('')
    try {
      const result = await savePostSocialLink(postId, platform.id, url.trim() || null)
      if (result.success) onSaved(result.url)
      else setError(result.error)
    } catch {
      setError('Не удалось сохранить ссылку')
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog ref={ref} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!pending) onCancel() }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg border border-white/15 bg-[#151012] p-4 text-white backdrop:bg-black/70 sm:p-6">
      <form onSubmit={event => { event.preventDefault(); void save() }}>
        <h2 id={titleId} className="font-display text-xl font-bold">Ссылка на публикацию</h2>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-stretch gap-2">
          <label htmlFor={`${titleId}-url`}
            className={`flex min-w-0 items-center justify-center break-all border border-white/15 px-2 py-2 text-center font-nav text-[10px] font-bold uppercase ${filled ? 'bg-[#ff3b30]' : 'bg-[#0a0708]'}`}>
            {platform.name}
          </label>
          <input id={`${titleId}-url`} aria-label={`Ссылка на публикацию в ${platform.name}`} autoFocus
            type="url" disabled={pending} value={url} placeholder="https://…" onChange={event => setUrl(event.target.value)}
            className="min-h-11 w-full min-w-0 border border-white/20 bg-[#0a0708] px-3 text-sm focus:border-[#ff3b30] focus:outline-none" />
        </div>
        {initialUrl && !filled && <p className="mt-2 text-xs text-white/65">Сохранение пустого поля отвяжет ссылку.</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={pending} className="min-h-11 border border-white/20 px-4 text-sm">
            Отменить
          </button>
          <button type="submit" disabled={pending || (!filled && !initialUrl)}
            className="min-h-11 bg-[#ff3b30] px-4 text-sm font-bold disabled:opacity-50">
            {pending ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
