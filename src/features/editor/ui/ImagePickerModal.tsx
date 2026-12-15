'use client'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { useEffect, useRef, useState } from 'react'
import { uploadToS3 } from '@/features/media/lib/uploadToS3'
import { registerMedia } from '@/features/media/actions/registerMedia'
import { isSafeImageUrl } from '@/features/editor/lib/validateImageUrl'

interface MediaFile { id: string; key: string; filename: string; type: string }

interface Props {
  open: boolean
  onClose: () => void
  /** Called with all selected images at once. */
  onInsert: (items: { key: string; src: string }[]) => void
  single?: boolean
  allowExternal?: boolean
  libraryOnly?: boolean
  initialKeys?: string[]
}

export function ImagePickerModal({ open, onClose, onInsert, single = false, allowExternal = true, libraryOnly = false, initialKeys }: Props) {
  const [files, setFiles] = useState<MediaFile[]>([])
  const [activeTab, setTab] = useState<'library' | 'upload' | 'link'>('library')
  const tab = libraryOnly ? 'library' : activeTab
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const mediaBase = useMediaBaseUrl()
  const selectionOrder = libraryOnly ? Array.from(selectedKeys) : []

  useEffect(() => {
    if (!open) return
    if (!allowExternal) setTab(current => current === 'link' ? 'library' : current)
    setError(null)
    setLinkError(null)
    setLinkUrl('')
    setSelectedKeys(new Set(initialKeys))
    if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal()
    const request = new AbortController()
    fetch('/api/admin/media?type=IMAGE', { signal: request.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Не удалось открыть медиатеку')
        const data = await response.json() as { files?: MediaFile[] }
        if (!request.signal.aborted) setFiles(data.files ?? [])
      })
      .catch(() => { if (!request.signal.aborted) setError('Не удалось открыть медиатеку') })
    return () => request.abort()
  }, [open, allowExternal, initialKeys])

  useEffect(() => {
    if (open && tab === 'link') linkInputRef.current?.focus()
  }, [open, tab])

  if (!open) return null

  function toggleSelect(key: string) {
    setSelectedKeys(prev => {
      if (single) return prev.has(key) ? new Set() : new Set([key])
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function handleInsertSelected() {
    const keys = libraryOnly ? selectionOrder : files.filter(file => selectedKeys.has(file.key)).map(file => file.key)
    const items = keys.map(key => ({ key, src: getMediaUrl(key, mediaBase) }))
    if (items.length === 0) return
    onInsert(items)
    onClose()
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files
    if (!selected?.length) return
    setError(null)
    const arr = single ? Array.from(selected).slice(0, 1) : Array.from(selected)
    const inserted: { key: string; src: string }[] = []
    try {
      for (let i = 0; i < arr.length; i++) {
        setProgress({ current: i + 1, total: arr.length })
        const result = await uploadToS3(arr[i])
        if (result.success && result.key) {
          inserted.push({ key: result.key, src: getMediaUrl(result.key, mediaBase) })
        }
      }
    } catch {
      setError('Не удалось загрузить изображение')
    } finally {
      setProgress(null)
      if (inputRef.current) inputRef.current.value = ''
    }
    if (inserted.length > 0) {
      onInsert(inserted)
      onClose()
    } else setError('Не удалось загрузить изображение')
  }

  async function handleInsertLink() {
    const url = linkUrl.trim()
    if (!url) return
    if (!isSafeImageUrl(url)) {
      setLinkError('Введите прямую ссылку на изображение (.jpg, .png, .gif, .webp)')
      return
    }
    setLinkError(null)

    // Register in media DB (best-effort — external URL stored as key)
    const filename = url.split('/').pop()?.split('?')[0] ?? 'image.jpg'
    registerMedia({ key: url, filename, size: 0, contentType: 'image/jpeg' }).catch(() => {})

    onInsert([{ key: url, src: url }])
    onClose()
  }

  const uploading = progress !== null

  const TAB_LABELS: Record<'library' | 'upload' | 'link', string> = {
    library: 'Медиатека',
    upload: 'Загрузить',
    link: 'Ссылка',
  }

  return (
    <dialog ref={dialogRef} aria-label="Выбор изображения" className="m-auto bg-transparent p-0 text-white backdrop:bg-black/70"
      style={{ width: 'min(640px, calc(100% - 24px))' }}
      onCancel={event => { event.preventDefault(); onClose() }}>
      <div style={{ background: '#0e0a0b', border: '1px solid rgba(255,255,255,0.12)', maxHeight: '80dvh', display: 'flex', flexDirection: 'column' }}>
        <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div className="flex gap-1">
            {libraryOnly ? <h2 className="px-3 text-sm font-bold">Медиатека</h2> :
              (['library', 'upload', 'link'] as const).filter(tab => allowExternal || tab !== 'link').map(t => (
              <button
                key={t}
                onClick={() => { setTab(t); setError(null) }}
                className="font-nav font-bold text-[11px] tracking-[0.06em] uppercase"
                style={{ padding: '6px 12px', background: tab === t ? 'rgba(255,255,255,0.08)' : 'transparent', border: 'none', color: tab === t ? '#fff' : 'rgba(255,255,255,0.45)', cursor: 'pointer' }}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>
          <button aria-label="Закрыть выбор изображения" onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: 20 }}>×</button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
          {error && <p role="status" className="mb-2 font-body text-xs text-[#ff7568]">{error}</p>}
          {tab === 'library' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10 }}>
              {files.map(file => {
                const isSelected = selectedKeys.has(file.key)
                return (
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    key={file.id}
                    onClick={() => toggleSelect(file.key)}
                    style={{
                      cursor: 'pointer',
                      border: isSelected ? '2px solid #ff3b30' : '2px solid rgba(255,255,255,0.1)',
                      position: 'relative',
                      transition: 'border-color 0.15s',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={getMediaUrl(file.key, mediaBase)} alt={file.filename} style={{ width: '100%', height: 90, objectFit: 'cover', display: 'block' }} />
                    {isSelected && (
                      <div aria-hidden="true" className="grid place-items-center text-[11px] font-bold text-white" style={{
                        position: 'absolute', top: 6, right: 6,
                        width: 20, height: 20, borderRadius: '50%',
                        background: '#ff3b30', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {libraryOnly ? selectionOrder.indexOf(file.key) + 1 : <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                          <path d="M2 5l2 2 4-4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>}
                      </div>
                    )}
                    <div className="font-nav text-[9px]" style={{ padding: '4px 6px', color: 'rgba(255,255,255,0.5)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {file.filename}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {tab === 'upload' && (
            <div className="relative" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, border: '2px dashed rgba(255,255,255,0.2)', gap: 12 }}>
              <span className="font-body font-light text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
                {uploading
                  ? `Загрузка ${progress.current} из ${progress.total}...`
                  : 'Нажмите для выбора файлов'}
              </span>
              <input
                ref={inputRef}
                type="file"
                multiple={!single}
                accept="image/*"
                aria-label={single ? 'Загрузить изображение' : 'Загрузить изображения'}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:opacity-100"
                onChange={handleUpload}
                disabled={uploading}
              />
            </div>
          )}

          {allowExternal && tab === 'link' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="font-body font-light text-sm" style={{ color: 'rgba(255,255,255,0.5)', margin: 0 }}>
                Вставьте прямую ссылку на изображение
              </p>
              <input
                ref={linkInputRef}
                type="url"
                placeholder="https://example.com/photo.jpg"
                value={linkUrl}
                onChange={e => { setLinkUrl(e.target.value); setLinkError(null) }}
                onKeyDown={e => { if (e.key === 'Enter') handleInsertLink() }}
                className="font-body text-sm"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#fff',
                  padding: '10px 12px',
                  outline: 'none',
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              />
              {linkError && (
                <span className="font-body font-light text-xs" style={{ color: '#ff5a4a' }}>{linkError}</span>
              )}
              {/* Preview */}
              {isSafeImageUrl(linkUrl.trim()) && (
                <div style={{ position: 'relative', width: '100%', height: 180, background: 'rgba(255,255,255,0.04)' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={linkUrl.trim()}
                    alt="Preview"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    onError={() => setLinkError('Не удалось загрузить изображение по этой ссылке')}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {tab === 'library' && selectedKeys.size > 0 && (
          <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={handleInsertSelected}
              className="font-nav font-bold text-[11px] tracking-[0.06em] uppercase"
              style={{ background: '#ff3b30', color: '#fff', border: 'none', padding: '9px 20px', cursor: 'pointer' }}
            >
              {initialKeys ? 'Применить' : 'Вставить'} {selectedKeys.size > 1 ? `(${selectedKeys.size})` : ''}
            </button>
          </div>
        )}

        {tab === 'link' && linkUrl.trim() && (
          <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={handleInsertLink}
              className="font-nav font-bold text-[11px] tracking-[0.06em] uppercase"
              style={{ background: '#ff3b30', color: '#fff', border: 'none', padding: '9px 20px', cursor: 'pointer' }}
            >
              Вставить
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
