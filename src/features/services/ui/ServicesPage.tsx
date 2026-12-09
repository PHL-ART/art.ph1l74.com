'use client'

import { ConfirmDeleteDialog } from '@/shared/ui/ConfirmDeleteDialog'
import { useCallback, useEffect, useState } from 'react'
import { AdminSidebar } from '@/features/admin/ui/AdminSidebar'
import { CrossPostingBlock } from './CrossPostingBlock'
import { AfterPostingBlock } from './AfterPostingBlock'

interface Service {
  id: string
  name: string
  slug: string
  iconUrl: string | null
  type: string
}

export function ServicesPage() {
  const [crossServices, setCrossServices] = useState<Service[]>([])
  const [afterServices, setAfterServices] = useState<Service[]>([])

  const fetchAll = useCallback(async () => {
    const [cross, after] = await Promise.all([
      fetch('/api/admin/services?type=CROSS_POSTING').then(r => r.json()),
      fetch('/api/admin/services?type=AFTER_POSTING').then(r => r.json()),
    ])
    setCrossServices(cross.services ?? [])
    setAfterServices(after.services ?? [])
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  async function handleAddCross(data: { name: string; slug: string; apiToken: string; config: Record<string, string> | null }) {
    await fetch('/api/admin/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, type: 'CROSS_POSTING' }),
    })
    fetchAll()
  }

  async function handleAddAfter(data: { name: string; slug: string; iconUrl?: string }) {
    await fetch('/api/admin/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, type: 'AFTER_POSTING' }),
    })
    fetchAll()
  }

  const [serviceToDelete, setServiceToDelete] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function requestDelete(id: string) {
    const service = [...crossServices, ...afterServices].find(item => item.id === id)
    if (!service) return
    setDeleteError('')
    setServiceToDelete(service)
  }

  async function handleDelete() {
    if (!serviceToDelete) return
    setDeleting(true)
    setDeleteError('')
    try {
      const response = await fetch(`/api/admin/services/${serviceToDelete.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Failed to delete service')
      setServiceToDelete(null)
      void fetchAll()
    } catch {
      setDeleteError('Не удалось удалить площадку.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex min-h-screen" style={{ background: '#0e0a0b', color: '#fff' }}>
      <AdminSidebar />
      <div className="flex flex-col flex-1 min-w-0">
        {/* Page header */}
        <div
          className="px-8 py-5"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          <h1 className="font-display font-bold m-0" style={{ fontSize: 24 }}>
            Сервисы
          </h1>
        </div>

        {/* Two-column grid: CrossPosting | AfterPosting */}
        <div
          style={{
            padding: '24px 32px',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 24,
            alignItems: 'start',
          }}
        >
          <CrossPostingBlock
            services={crossServices}
            onAdd={handleAddCross}
            onDelete={requestDelete}
          />
          <AfterPostingBlock
            services={afterServices}
            onAdd={handleAddAfter}
            onDelete={requestDelete}
          />
        </div>
      </div>
      {serviceToDelete && (
        <ConfirmDeleteDialog title="Удалить площадку?" description={`«${serviceToDelete.name}» будет удалена из настроек студии.`}
          pending={deleting} error={deleteError} onCancel={() => setServiceToDelete(null)} onConfirm={handleDelete} />
      )}
    </div>
  )
}
