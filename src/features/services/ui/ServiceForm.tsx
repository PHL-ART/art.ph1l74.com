'use client'

import { Switch } from '@mantine/core'

import { useState } from 'react'
import { StudioDialog, studioField, studioPrimary, studioSecondary } from '@/shared/ui/StudioDialog'
import { platformFields } from '../platformFields'

export interface CatalogService {
  id: string
  name: string
  slug: string
  iconUrl: string | null
  hasToken: boolean
  configured: boolean
  crossPostingEnabled: boolean
  config: Record<string, string>
}

export function ServiceForm({ service, onClose, onSaved }: {
  service: CatalogService | null; onClose: () => void; onSaved: (service: CatalogService) => void
}) {
  const [name, setName] = useState(service?.name ?? '')
  const [slug, setSlug] = useState(service?.slug ?? '')
  const [iconUrl, setIconUrl] = useState(service?.iconUrl ?? '')
  const [enabled, setEnabled] = useState(service?.crossPostingEnabled ?? false)
  const [token, setToken] = useState('')
  const [config, setConfig] = useState(service?.config ?? {})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const normalizedSlug = slug.trim().toLowerCase()
  const fields = platformFields(normalizedSlug)
  const hasToken = service?.slug === normalizedSlug && service.hasToken

  async function save() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(service ? `/api/admin/services/${service.id}` : '/api/admin/services', {
        method: service ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, slug, iconUrl, crossPostingEnabled: enabled, apiToken: token, config }),
      })
      const body = await response.json().catch(() => ({}))
      if (response.ok && body.service) onSaved(body.service)
      else setError(body.error ?? 'Не удалось сохранить сервис.')
    } catch {
      setError('Не удалось сохранить сервис.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <StudioDialog title={service ? 'Редактировать сервис' : 'Добавить сервис'} busy={busy} onClose={onClose}>
      <form onSubmit={event => { event.preventDefault(); void save() }}>
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          <label className="grid gap-1 text-sm">Название
            <input autoFocus required value={name} onChange={event => setName(event.target.value)} className={studioField} />
          </label>
          <label className="grid gap-1 text-sm">Slug
            <input required value={slug} onChange={event => {
              setSlug(event.target.value)
              setConfig({})
              setToken('')
            }} placeholder="telegram" className={studioField} />
          </label>
          <label className="grid gap-1 text-sm">Иконка
            <input type="url" value={iconUrl} onChange={event => setIconUrl(event.target.value)} placeholder="https://example.com/icon.png" className={studioField} />
            <span className="text-xs text-white/60">Прямой HTTP(S)-адрес изображения. Пустое поле покажет первые буквы названия.</span>
          </label>
          <section className="grid gap-3 border border-white/10 p-3">
            <label className="flex items-center justify-between gap-3 text-sm font-bold">
              Кросс-постинг
              <Switch aria-label="Кросс-постинг" checked={enabled} onChange={event => setEnabled(event.currentTarget.checked)} />
            </label>
            {enabled && (fields ? (
              <>
                <label className="grid gap-1 text-sm">Токен API
                  <input type="password" autoComplete="new-password" required={!hasToken} value={token} onChange={event => setToken(event.target.value)}
                    placeholder={hasToken ? 'Сохранён. Заполните для замены' : undefined} className={studioField} />
                </label>
                {fields.map(field => (
                  <label key={field.key} className="grid gap-1 text-sm">{field.label}
                    <input required={!field.optional} value={config[field.key] ?? ''} placeholder={field.placeholder}
                      onChange={event => setConfig(previous => ({ ...previous, [field.key]: event.target.value }))} className={studioField} />
                  </label>
                ))}
              </>
            ) : <p className="text-xs text-white/65">Доступные slug для API: telegram, vk, instagram, threads.</p>)}
          </section>
        </fieldset>
        {error && <p role="alert" className="mt-3 text-sm text-[var(--studio-action-text)]">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className={studioSecondary}>Отменить</button>
          <button type="submit" disabled={busy || (enabled && !fields)} className={studioPrimary}>Сохранить</button>
        </div>
      </form>
    </StudioDialog>
  )
}
