'use client'

import { useEffect, useState } from 'react'
import { savePostSocialLink } from '@/features/admin/actions/savePostSocialLink'

export interface SourcePlatform {
  id: string
  name: string
}

export interface PostSourceLink {
  socialId: string
  url: string
}

const fieldClass = 'w-full rounded border border-white/15 bg-[#151012] px-3 py-2 text-sm text-white'
const buttonClass = 'min-h-[40px] rounded border border-white/15 px-3 py-1 text-sm hover:border-white/40 disabled:opacity-40'

export function SourceLinksEditor({ postId, platforms, links, onChange }: {
  postId: string
  platforms: SourcePlatform[]
  links: PostSourceLink[]
  onChange?: () => void
}) {
  const [selectedId, setSelectedId] = useState('')
  const [saved, setSaved] = useState(links)
  useEffect(() => setSaved(links), [links])
  const platform = platforms.find(item => item.id === selectedId)
  const current = saved.find(link => link.socialId === selectedId && link.url)

  if (!platforms.length) {
    return (
      <a href="/admin/services" className="text-sm text-white/65 underline underline-offset-4">
        Настроить площадки для ссылок
      </a>
    )
  }

  return (
    <section className="flex flex-col gap-2">
      <label className="font-nav text-[10px] font-bold uppercase tracking-widest text-white/60" htmlFor="source-platform">
        Ссылки на публикации
      </label>
      <select id="source-platform" value={selectedId} className={fieldClass} onChange={event => setSelectedId(event.target.value)}>
        <option value="">Выбрать площадку</option>
        {platforms.map(item => (
          <option value={item.id} key={item.id}>
            {item.name}{saved.some(link => link.socialId === item.id && link.url) ? ' · есть ссылка' : ''}
          </option>
        ))}
      </select>
      {platform && (
        <LinkForm
          key={platform.id}
          postId={postId}
          platform={platform}
          link={current}
          onSaved={url => {
            setSaved(previous => {
              const otherLinks = previous.filter(link => link.socialId !== platform.id)
              return url ? [...otherLinks, { socialId: platform.id, url }] : otherLinks
            })
            onChange?.()
          }}
        />
      )}
    </section>
  )
}

function LinkForm({ postId, platform, link, onSaved }: {
  postId: string
  platform: SourcePlatform
  link?: PostSourceLink
  onSaved: (url: string | null) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const url = draft ?? link?.url ?? ''
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function save(value: string | null) {
    setPending(true)
    setError('')
    setNotice('')
    try {
      const result = await savePostSocialLink(postId, platform.id, value)
      if (!result.success) {
        setError(result.error)
        return
      }
      onSaved(result.url)
      setDraft(null)
      setNotice(result.url ? 'Ссылка сохранена' : 'Ссылка удалена')
    } catch {
      setError('Не удалось сохранить ссылку')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); void save(url) }}>
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-2">
        <input aria-label={`Ссылка на публикацию в ${platform.name}`} className={fieldClass}
          type="url" required placeholder="https://…" value={url} onChange={event => setDraft(event.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={buttonClass} disabled={!url.trim()}>Сохранить</button>
          {link && <button type="button" className={buttonClass} onClick={() => void save(null)}>Удалить</button>}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {notice && <p role="status" className="text-sm text-white/65">{notice}</p>}
    </form>
  )
}
