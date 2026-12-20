'use client'

import { useState, type ReactNode } from 'react'
import { ScrollArea } from '@mantine/core'
import { articleFont } from '@/shared/lib/articleFont'
import { StudioDialog, studioSecondary } from '@/shared/ui/StudioDialog'
import { AudioPlayerProvider } from '@/features/audio/ui/AudioPlayerProvider'

export function PostPreviewDialog({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const [fullScreen, setFullScreen] = useState(false)
  const fullScreenHeight = 'calc(100dvh - 62px)'

  return (
    <StudioDialog title="Предпросмотр" size={1280} fullScreen={fullScreen} onClose={onClose}
      headerAction={
        <button type="button" className={`${studioSecondary} ml-auto shrink-0 px-2 aria-pressed:bg-white/10 sm:px-4`}
          aria-pressed={fullScreen} onClick={() => setFullScreen(value => !value)}>
          На весь экран
        </button>
      }>
      <ScrollArea.Autosize h={fullScreen ? fullScreenHeight : undefined}
        mah={fullScreen ? fullScreenHeight : 'min(75dvh, calc(90dvh - 62px))'}
        type="auto" scrollbars="y" offsetScrollbars="present"
        viewportRef={node => { if (node) node.dataset.specialScroll = '' }}
        className={`${articleFont.variable} bg-[var(--color-bg)]`}>
        <AudioPlayerProvider>
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </AudioPlayerProvider>
      </ScrollArea.Autosize>
    </StudioDialog>
  )
}
