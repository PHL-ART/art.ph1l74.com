'use client'

import { useEffect, useState, type ChangeEvent } from 'react'
import { uploadToS3 } from '@/features/media/lib/uploadToS3'
import { StudioDialog, studioField, studioPrimary } from '@/shared/ui/StudioDialog'

type AudioFile = { key: string; filename: string; type: string }

export function AudioPickerDialog({ onPick, onClose }: {
  onPick: (key: string) => void
  onClose: () => void
}) {
  const [files, setFiles] = useState<AudioFile[] | null>(null)
  const [selected, setSelected] = useState('')
  const [libraryError, setLibraryError] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    fetch('/api/admin/media?type=AUDIO', { signal: request.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Media library unavailable')
        const { files }: { files: AudioFile[] } = await response.json()
        if (!request.signal.aborted) setFiles(files.filter(file => file.type === 'AUDIO'))
      })
      .catch(() => { if (!request.signal.aborted) setLibraryError(true) })
    return () => request.abort()
  }, [])

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || uploading) return
    if (!/\.mp3$/i.test(file.name) || !file.size) {
      setUploadError('Выберите непустой файл MP3.')
      return
    }

    setUploadError('')
    setUploading(true)
    try {
      // Some platforms leave File.type empty for MP3. Presigning and media registration need its MIME type.
      const mp3 = file.type === 'audio/mpeg' ? file : new File([file], file.name, { type: 'audio/mpeg' })
      const result = await uploadToS3(mp3)
      if (!result.success || !result.key) throw new Error('Upload failed')
      onPick(result.key)
    } catch {
      setUploadError('Не удалось загрузить MP3. Попробуйте ещё раз.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <StudioDialog title="Файл выпуска" busy={uploading} onClose={onClose}>
      <div className="space-y-5 font-nav text-sm">
        <div className="space-y-2">
          {files?.length ? <>
            <label className="block">
              <span className="mb-1 block">Аудио из медиатеки</span>
              <select className={studioField} value={selected} onChange={event => setSelected(event.target.value)} disabled={uploading}>
                <option value="">Выберите файл</option>
                {files.map(file => <option key={file.key} value={file.key}>{file.filename}</option>)}
              </select>
            </label>
            <button type="button" className={studioPrimary} disabled={!selected || uploading} onClick={() => onPick(selected)}>
              Использовать файл
            </button>
          </> : <p role="status">{libraryError ? 'Не удалось открыть медиатеку.' : files ? 'В медиатеке пока нет аудио.' : 'Загружается медиатека…'}</p>}
        </div>
        <label className="block space-y-1">
          <span className="block">Загрузить MP3</span>
          <input type="file" accept=".mp3,audio/mpeg" onChange={upload} disabled={uploading}
            className="block w-full text-sm file:mr-2 file:min-h-11 file:border-0 file:bg-[var(--studio-action)] file:px-3 file:text-white" />
        </label>
        {uploading && <p role="status">Загружается MP3…</p>}
        {uploadError && <p role="alert">{uploadError}</p>}
      </div>
    </StudioDialog>
  )
}
