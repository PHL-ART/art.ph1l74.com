'use client'

import { Badge } from '@mantine/core'
import { useState } from 'react'
import { ComboboxSelect } from '@/features/editor/ui/ComboboxSelect'
import { studioPrimary } from '@/shared/ui/StudioDialog'
import { updatePostTags } from '../actions/updatePostTags'
import type { AdminPost, EditTaxonomy } from '../types'

export function PostTagsEditor({ post, options, onSaved }: {
  post: AdminPost
  options: EditTaxonomy['tags']
  onSaved: (tags: NonNullable<AdminPost['tags']>) => void
}) {
  const [draft, setDraft] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saved = post.tags ?? []
  const ids = saved.flatMap(tag => {
    const id = tag.id ?? options.find(option => option.name === tag.name)?.id
    return id ? [id] : []
  })
  const changed = draft !== null && (ids.length !== draft.length || ids.some(id => !draft.includes(id)))

  function discard() {
    setDraft(null)
    setError('')
  }

  async function save() {
    if (!draft || !changed || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await updatePostTags(post.id, draft)
      if (!result.success) { setError(result.error); return }
      onSaved(result.tags)
      discard()
    } catch {
      setError('Не удалось сохранить теги. Повторите попытку.')
    } finally {
      setBusy(false)
    }
  }

  return <section aria-label="Теги материала">
    <h4 className="mb-1 font-nav text-[11px] font-semibold uppercase tracking-wide text-white/70">Теги</h4>
    {draft === null ? (
      <button type="button" aria-label="Редактировать теги" onClick={() => setDraft(ids)}
        className="flex min-h-10 w-full flex-wrap items-center gap-1.5 border border-white/10 p-2 text-left text-sm hover:border-white/30">
        {saved.length ? saved.map(tag => <Badge key={tag.id ?? tag.name} variant="outline">{tag.name}</Badge>) : 'Добавить теги'}
      </button>
    ) : (
      <div className="grid gap-2" onBlur={event => {
        // Поле и кнопка сохранения образуют одну область фокуса.
        if (!busy && !event.currentTarget.contains(event.relatedTarget)) discard()
      }} onKeyDown={event => {
        if (event.key === 'Escape' && !busy) discard()
      }}>
        <ComboboxSelect label="Теги" autoFocus disabled={busy}
          options={options} value={draft} onChange={setDraft} placeholder="Найти тег" />
        {changed && <button type="button" disabled={busy} className={studioPrimary} onClick={() => void save()}>
          {busy ? 'Сохранение…' : 'Изменить теги'}
        </button>}
        {error && <p role="alert" className="text-sm text-[var(--studio-action-text)]">{error}</p>}
      </div>
    )}
  </section>
}
