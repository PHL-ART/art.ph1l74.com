'use client'

import { useEffect, useState } from 'react'
import { AdminSidebar } from '@/features/admin/ui/AdminSidebar'
import { ConfirmDeleteDialog } from '@/shared/ui/ConfirmDeleteDialog'
import { ServiceIcon } from '@/shared/ui/ServiceIcon'
import { studioPrimary } from '@/shared/ui/StudioDialog'
import { ServiceForm, type CatalogService } from './ServiceForm'

export function ServicesPage() {
  const [services, setServices] = useState<CatalogService[] | null>(null)
  const [editing, setEditing] = useState<{ service: CatalogService | null } | null>(null)
  const [loadError, setLoadError] = useState('')
  const [deleting, setDeleting] = useState<CatalogService | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    fetch('/api/admin/services')
      .then(async response => {
        if (!response.ok) throw new Error('Failed to load catalog')
        setServices((await response.json()).services)
      })
      .catch(() => setLoadError('Не удалось загрузить сервисы.'))
  }, [])

  async function remove() {
    if (!deleting) return
    setBusy(true)
    setDeleteError('')
    try {
      const response = await fetch(`/api/admin/services/${deleting.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        setDeleteError(body.error ?? 'Не удалось удалить сервис.')
        return
      }
      setServices(current => current?.filter(service => service.id !== deleting.id) ?? [])
      setDeleting(null)
    } catch {
      setDeleteError('Не удалось удалить сервис.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-[#0e0a0b] text-white">
      <AdminSidebar />
      <main className="min-w-0 flex-1">
        <header className="border-b border-white/10 px-5 py-5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-bold">Сервисы</h1>
            <button type="button" className={studioPrimary} onClick={() => setEditing({ service: null })}>Добавить сервис</button>
          </div>
        </header>
        <section className="mx-5 my-6 max-w-4xl sm:mx-8">
          {loadError && <p role="alert" className="text-sm text-[var(--studio-action-text)]">{loadError}</p>}
          {!services && !loadError && <p role="status" className="text-sm text-white/65">Загрузка…</p>}
          {services?.length === 0 && <p className="text-sm text-white/65">Сервисов пока нет.</p>}
          {Boolean(services?.length) && (
            <ul className="divide-y divide-white/10 border border-white/10">
              {services?.map(service => (
                <li key={service.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ServiceIcon name={service.name} iconUrl={service.iconUrl} />
                    <div className="min-w-0">
                      <p className="break-words font-display text-sm font-bold">{service.name}</p>
                      <p className="break-all text-xs text-white/55">{service.slug}</p>
                    </div>
                  </div>
                  <span className="text-xs text-white/65">{service.configured ? 'Кросс-постинг включён' : service.crossPostingEnabled ? 'Нужна настройка API' : 'Ручная привязка'}</span>
                  <div className="flex gap-3 text-xs">
                    <button type="button" className="min-h-10 underline" onClick={() => setEditing({ service })}>Редактировать</button>
                    <button type="button" className="min-h-10 text-[var(--studio-action-text)]" onClick={() => { setDeleteError(''); setDeleting(service) }}>Удалить</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      {editing && <ServiceForm service={editing.service} onClose={() => setEditing(null)} onSaved={service => {
        setServices(current => [...(current ?? []).filter(item => item.id !== service.id), service]
          .sort((a, b) => a.name.localeCompare(b.name, 'ru')))
        setEditing(null)
      }} />}
      {deleting && (
        <ConfirmDeleteDialog title="Удалить сервис?" description={`Сервис «${deleting.name}» будет удалён из каталога.`}
          pending={busy} error={deleteError} onCancel={() => setDeleting(null)} onConfirm={remove} />
      )}
    </div>
  )
}
