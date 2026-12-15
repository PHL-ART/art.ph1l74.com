'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Switch } from '@mantine/core'
import { StudioDialog, studioPrimary, studioSecondary } from '@/shared/ui/StudioDialog'

export function CrossPostingDialogButton({ providers, channels, onApply }: {
  providers: { id: string; slug: string; name: string }[]
  channels: Record<string, boolean>
  onApply: (slugs: string[]) => void
}) {
  const [selected, setSelected] = useState<string[] | null>(null)

  return (
    <>
      <button type="button" className={studioPrimary} aria-haspopup="dialog"
        onClick={() => setSelected(providers.filter(provider => channels[provider.slug]).map(provider => provider.slug))}>
        Кросс-постинг
      </button>
      {selected && (
        <StudioDialog title="Кросс-постинг" onClose={() => setSelected(null)}>
          {providers.length ? (
            <ul className="divide-y divide-white/10 border border-white/10">
              {providers.map(provider => (
                <li key={provider.id}>
                  <Switch className="p-3" label={provider.name} labelPosition="left" checked={selected.includes(provider.slug)}
                      onChange={event => {
                        const checked = event.currentTarget.checked
                        setSelected(previous => checked ? [...(previous ?? []), provider.slug] : (previous ?? []).filter(slug => slug !== provider.slug))
                      }} />
                </li>
              ))}
            </ul>
          ) : <Link href="/admin/services" className="text-sm underline">Настроить кросс-постинг в сервисах</Link>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={studioSecondary} onClick={() => setSelected(null)}>Отменить</button>
            <button type="button" className={studioPrimary} onClick={() => { onApply(selected); setSelected(null) }}>ОК</button>
          </div>
        </StudioDialog>
      )}
    </>
  )
}
