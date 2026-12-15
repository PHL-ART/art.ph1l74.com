'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ComboboxSelect } from '@/features/editor/ui/ComboboxSelect'
import { StudioDialog, studioPrimary, studioSecondary } from '@/shared/ui/StudioDialog'
import { bulkEditPublished } from '../actions/bulkEditPublished'
import { fetchAdminPosts } from '../lib/fetchAdminPosts'
import type { EditTaxonomy } from '../types'

interface Props {
  postIds: string[]
  disabled: boolean
  busy: boolean
  onBusyChange: (busy: boolean) => void
  mobileOpen: boolean
  onMobileClose: () => void
  onSaved: (count: number) => void
}

export function ArchiveBulkEdit({ postIds, disabled, busy, onBusyChange, mobileOpen, onMobileClose, onSaved }: Props) {
  const [taxonomy, setTaxonomy] = useState<EditTaxonomy | null>(null)
  const [taxonomyError, setTaxonomyError] = useState('')
  const [revision, setRevision] = useState(0)
  const [category, setCategory] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [saveError, setSaveError] = useState('')
  const saving = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    setTaxonomyError('')
    fetchAdminPosts<EditTaxonomy>('mode=taxonomy', controller.signal)
      .then(data => { if (!controller.signal.aborted) setTaxonomy(data) })
      .catch(error => { if (!controller.signal.aborted) setTaxonomyError((error as Error).message) })
    return () => controller.abort()
  }, [revision])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || saving.current || !postIds.length || !taxonomy || (!category.length && !tags.length)) return
    saving.current = true
    onBusyChange(true)
    setSaveError('')
    try {
      const result = await bulkEditPublished({ postIds, categoryId: category[0] ?? null, tagIds: tags })
      if (result.success) onSaved(result.count)
      else setSaveError(result.error)
    } catch {
      setSaveError('Не удалось получить результат сохранения. Повторите попытку.')
    } finally {
      saving.current = false
      onBusyChange(false)
    }
  }

  function renderForm(inDialog = false) {
    const locked = busy || disabled
    return (
      <form className="grid gap-4" onSubmit={submit} aria-busy={busy}>
        {inDialog && <p className="text-sm text-white/75">Выбрано {postIds.length}</p>}
        {taxonomyError && (
          <p role="alert" className="text-sm text-[var(--studio-action-text)]">
            {taxonomyError}{' '}
            <button type="button" className="underline" onClick={() => setRevision(value => value + 1)}>Повторить</button>
          </p>
        )}
        {!taxonomy && !taxonomyError && <p role="status" className="text-sm text-white/65">Загрузка разделов и тегов…</p>}
        {taxonomy && <>
          <div className="grid gap-1">
            <p className="text-sm font-bold">Раздел</p>
            <ComboboxSelect multiple={false} disabled={locked} label="Раздел" placeholder="Оставить как есть"
              options={taxonomy.categories} value={category} onChange={setCategory} />
            {category.length > 0 && <p className="text-xs text-white/65">Заменит все разделы выбранных материалов.</p>}
          </div>
          <div className="grid gap-1">
            <p className="text-sm font-bold">Добавить теги</p>
            <ComboboxSelect disabled={locked} label="Добавить теги" placeholder="Найти тег"
              options={taxonomy.tags} value={tags} onChange={setTags} />
            <p className="text-xs text-white/65">Существующие теги сохранятся.</p>
          </div>
        </>}
        {saveError && <p role="alert" className="text-sm text-[var(--studio-action-text)]">{saveError}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={studioPrimary}
            disabled={locked || !taxonomy || (!category.length && !tags.length)}>
            {busy ? 'Сохранение…' : `Применить · ${postIds.length}`}
          </button>
          {inDialog && <button type="button" className={studioSecondary} disabled={busy} onClick={onMobileClose}>Закрыть</button>}
        </div>
      </form>
    )
  }

  return (
    <>
      <section className="hidden border border-white/10 bg-[#181415] p-4 lg:block" aria-label="Массовое редактирование">
        <h2 className="mb-4 font-display text-lg font-bold">Массовое редактирование</h2>
        {renderForm()}
      </section>
      {mobileOpen && <StudioDialog title="Массовое редактирование" busy={busy} onClose={onMobileClose}>
        {renderForm(true)}
      </StudioDialog>}
    </>
  )
}
