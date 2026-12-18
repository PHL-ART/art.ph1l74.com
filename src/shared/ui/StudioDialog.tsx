'use client'

import { Modal, ScrollArea, type ModalProps } from '@mantine/core'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export const studioField = 'min-h-11 w-full min-w-0 border border-white/20 bg-[#0a0708] px-3 text-sm text-white focus:border-[var(--studio-action)] focus:outline-none'
export const studioPrimary = 'inline-flex min-h-11 items-center justify-center bg-[var(--studio-action)] px-4 font-nav text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[var(--studio-action-hover)] disabled:opacity-50'
export const studioSecondary = 'inline-flex min-h-11 items-center justify-center border border-white/20 px-4 font-nav text-[11px] font-bold uppercase tracking-wider text-white hover:bg-white/10 disabled:opacity-50'

const DialogParent = createContext<{ depth: number; setChildrenOpen: (update: (count: number) => number) => void } | null>(null)

interface StudioDialogProps extends Pick<ModalProps, 'title' | 'onClose' | 'children' | 'size' | 'withCloseButton' | 'fullScreen'> {
  busy?: boolean
  headerAction?: ReactNode
}

export function StudioDialog({
  busy, title, children, withCloseButton = true, headerAction, ...props
}: StudioDialogProps) {
  const parent = useContext(DialogParent)
  const updateParent = parent?.setChildrenOpen
  const depth = parent ? parent.depth + 1 : 0
  const [childrenOpen, setChildrenOpen] = useState(0)

  useEffect(() => {
    // В мобильной панели поверх материала может открыться второй диалог.
    // Escape и фокус в этот момент принадлежат только верхнему окну.
    updateParent?.(count => count + 1)
    return () => updateParent?.(count => count - 1)
  }, [updateParent])

  return <Modal.Root opened centered size="lg" padding="lg" scrollAreaComponent={ScrollArea.Autosize}
    zIndex={200 + depth} trapFocus={!childrenOpen} closeOnClickOutside={!busy && !childrenOpen}
    closeOnEscape={!busy && !childrenOpen}
    classNames={{ content: 'studio-dialog border border-white/15' }}
    styles={{
      title: { fontWeight: 700, fontSize: '1.125rem' },
      ...(headerAction && {
        header: { gap: 8, minHeight: 60, padding: '8px 12px' },
        body: { padding: 0 },
        close: { marginInlineStart: 0 },
      }),
    }}
    {...props}>
    <Modal.Overlay />
    <Modal.Content>
      {(title || withCloseButton || headerAction) && (
        <Modal.Header>
          {title && <Modal.Title>{title}</Modal.Title>}
          {headerAction}
          {withCloseButton && <Modal.CloseButton disabled={busy} aria-label="Закрыть" />}
        </Modal.Header>
      )}
      <Modal.Body>
        <DialogParent.Provider value={{ depth, setChildrenOpen }}>{children}</DialogParent.Provider>
      </Modal.Body>
    </Modal.Content>
  </Modal.Root>
}
