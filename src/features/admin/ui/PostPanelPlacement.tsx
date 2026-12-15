'use client'

import { ScrollArea } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { ReactNode } from 'react'
import { StudioDialog } from '@/shared/ui/StudioDialog'

export function PostPanelPlacement({ selected, onClose, children }: {
  selected: boolean; onClose: () => void; children: ReactNode
}) {
  const mobile = useMediaQuery('(max-width: 1023px)')
  if (mobile) return selected ? <StudioDialog title="Материал" onClose={onClose}>
    <div className="[&_[data-material-header]]:hidden [&_[data-calendar-panel]]:border-0 [&_[data-material-body]]:px-0">{children}</div>
  </StudioDialog> : null
  return <ScrollArea.Autosize type="auto" offsetScrollbars="present" scrollbars="y"
    mah="calc(100dvh - 3rem)" className="hidden min-w-0 lg:block">{children}</ScrollArea.Autosize>
}
