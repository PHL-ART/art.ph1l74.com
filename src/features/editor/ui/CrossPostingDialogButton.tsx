'use client'

import Link from 'next/link'
import { useState } from 'react'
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
                  <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-3 text-sm">
                    {provider.name}
                    <input type="checkbox" role="switch" checked={selected.includes(provider.slug)}
                      className="peer sr-only"
                      onChange={event => {
                        const checked = event.target.checked
                        setSelected(previous => checked ? [...(previous ?? []), provider.slug] : (previous ?? []).filter(slug => slug !== provider.slug))
                      }} />
                    <span aria-hidden="true" className="relative h-5 w-9 shrink-0 rounded-full bg-white/20 after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:content-[''] peer-checked:bg-[#ff3b30] peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2" />
                  </label>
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
