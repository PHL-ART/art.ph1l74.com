'use client'

import { Badge, ScrollArea, Switch } from '@mantine/core'

import { CrossPostingDialogButton } from './CrossPostingDialogButton'
import { DeletePostButton, studioActionClass } from '@/features/admin/ui/DeletePostButton'
import { studioSecondary } from '@/shared/ui/StudioDialog'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { useEffect, useRef, useState } from 'react'
import { ComboboxSelect, type ComboboxOption } from './ComboboxSelect'
import { SourceLinksEditor, type PostSourceLink, type SourcePlatform } from './SourceLinksEditor'
import { PublicationScheduleControls, type EditorPublicationSchedule, type EditorDelivery } from './PublicationScheduleControls'
import styles from './metadataPanel.module.css'

interface MediaFile { id: string; key: string; filename: string; type: string }

interface Props {
  hideTitle?: boolean
  postId: string
  onDeleted: (id: string) => void
  sourcePlatforms: SourcePlatform[]
  socialLinks: PostSourceLink[]
  status: string
  title: string
  slug: string
  isFeatured: boolean
  selectedCategoryIds: string[]
  selectedTagIds: string[]
  allCategories: ComboboxOption[]
  allTags: ComboboxOption[]
  saveStatus: 'saved' | 'saving' | 'unsaved'
  publishError: string | null
  scheduledAt: string
  storedDate: string
  timeZone: string
  publicationSchedule: EditorPublicationSchedule | null
  deliveries: EditorDelivery[]
  onSourceLinkChange: () => void
  scheduleBusy: boolean
  onTitleChange: (v: string) => void
  onSlugChange: (v: string) => void
  onIsFeaturedChange: (v: boolean) => void
  onCategoryChange: (ids: string[]) => void
  onTagChange: (ids: string[]) => void
  onCreateCategory: (name: string) => Promise<ComboboxOption>
  onCreateTag: (name: string) => Promise<ComboboxOption>
  onSave: () => void
  onPreview?: () => void
  onPublish: () => void
  onScheduledAtChange: (v: string) => void
  onCancelSchedule: () => void
  onRetryDelivery: (slug: string) => void
  providers: { id: string; name: string; slug: string }[]
  channelMap: Record<string, boolean>
  onChannelsChange: (slugs: string[]) => void
}

const LABEL = 'font-nav font-bold text-[10px] tracking-[0.1em] uppercase'
const MUTED: React.CSSProperties = { color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: 6 }
const tagFieldClasses = { input: styles.field, inputField: styles.tagInput }

export function MetadataPanel({
  hideTitle = false,
  postId,
  onDeleted,
  sourcePlatforms,
  socialLinks,
  status,
  title,
  slug,
  isFeatured,
  selectedCategoryIds,
  selectedTagIds,
  allCategories,
  allTags,
  saveStatus,
  publishError,
  scheduledAt,
  storedDate,
  timeZone,
  publicationSchedule,
  deliveries,
  onSourceLinkChange,
  scheduleBusy,
  onTitleChange,
  onSlugChange,
  onIsFeaturedChange,
  onCategoryChange,
  onTagChange,
  onCreateCategory,
  onCreateTag,
  onSave,
  onPreview,
  onPublish,
  onScheduledAtChange,
  onCancelSchedule,
  onRetryDelivery,
  providers,
  channelMap,
  onChannelsChange,
}: Props) {
  const mediaBase = useMediaBaseUrl()
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([])
  const [publishing, setPublishing] = useState(false)
  const dragRef = useRef<string | null>(null)

  const isPublished = status === 'PUBLISHED'

  useEffect(() => {
    fetch('/api/admin/media?type=IMAGE')
      .then(r => r.json())
      .then(d => setMediaFiles((d.files ?? []).slice(0, 12)))
      .catch(() => {})
  }, [])

  const saveLabel =
    saveStatus === 'saving' ? 'Сохранение...' :
    saveStatus === 'unsaved' ? 'Не сохранено' : 'Сохранено'

  async function handlePublish() {
    setPublishing(true)
    try {
      await onPublish()
    } finally {
      setPublishing(false)
    }
  }

  function handleDragStart(e: React.DragEvent, file: MediaFile) {
    dragRef.current = file.key
    e.dataTransfer.setData('text/plain', getMediaUrl(file.key, mediaBase))
    e.dataTransfer.setData('application/x-media-key', file.key)
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <ScrollArea type="auto" scrollbars="y" offsetScrollbars="present"
      className="w-full shrink-0 border-t border-white/[0.08] bg-[#0a0708] lg:h-full lg:w-[300px] lg:border-l lg:border-t-0">
      {/* Scrollable content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20, padding: 20 }}>

        {/* Save status indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              width: 6, height: 6, borderRadius: '50%',
              background: saveStatus === 'saved' ? '#34c759' : saveStatus === 'saving' ? '#ff9500' : 'var(--studio-action)',
              flexShrink: 0,
            }}
          />
          <span className="font-nav text-[10px] tracking-[0.08em] uppercase" style={{ color: 'rgba(255,255,255,0.45)' }}>
            {saveLabel}
          </span>
          {isPublished && (
            <Badge color="green" size="xs" variant="light" ml="auto">Опубликовано</Badge>
          )}
        </div>

        {/* Title */}
        {!hideTitle && <div>
          <label htmlFor="post-title" className={LABEL} style={MUTED}>Заголовок</label>
          <input
            id="post-title"
            value={title}
            onChange={e => onTitleChange(e.target.value)}
            placeholder="Без названия"
            className={styles.field}
          />
        </div>}

        {/* Slug */}
        <div>
          <label htmlFor="post-slug" className={LABEL} style={MUTED}>Slug</label>
          <input
            id="post-slug"
            value={slug}
            onChange={e => onSlugChange(e.target.value)}
            className={`${styles.field} ${styles.slug}`}
          />
        </div>

        {/* Categories */}
        <div>
          <span className={LABEL} style={MUTED}>Категории</span>
          <ComboboxSelect
            label="Категории"
            value={selectedCategoryIds}
            onChange={onCategoryChange}
            options={allCategories}
            onCreateNew={onCreateCategory}
            tagsClassNames={tagFieldClasses}
            placeholder="Поиск или создание…"
          />
        </div>

        {/* Tags */}
        <div>
          <span className={LABEL} style={MUTED}>Теги</span>
          <ComboboxSelect
            label="Теги"
            value={selectedTagIds}
            onChange={onTagChange}
            options={allTags}
            onCreateNew={onCreateTag}
            tagsClassNames={tagFieldClasses}
            placeholder="Поиск или создание…"
          />
        </div>

        <Switch label="На главной" checked={isFeatured} onChange={event => onIsFeaturedChange(event.currentTarget.checked)} />

        {/* Media library */}
        {mediaFiles.length > 0 && (
          <div>
            <span className={LABEL} style={MUTED}>Медиатека</span>
            <p className="font-nav text-[9px]" style={{ color: 'rgba(255,255,255,0.3)', marginBottom: 8 }}>
              Перетащите изображение в редактор
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {mediaFiles.map(file => (
                <div
                  key={file.id}
                  draggable
                  onDragStart={e => handleDragStart(e, file)}
                  style={{
                    cursor: 'grab',
                    border: '1px solid rgba(255,255,255,0.1)',
                    position: 'relative',
                    userSelect: 'none',
                  }}
                  title={file.filename}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getMediaUrl(file.key, mediaBase)}
                    alt={file.filename}
                    style={{ width: '100%', height: 60, objectFit: 'cover', display: 'block', pointerEvents: 'none' }}
                  />
                  <div
                    style={{
                      position: 'absolute', top: 3, left: 3,
                      background: 'rgba(0,0,0,0.5)', borderRadius: 2, padding: '1px 3px',
                    }}
                  >
                    <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
                      <path d="M1 3.5h7M1 5.5h7" stroke="rgba(255,255,255,0.7)" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <PublicationScheduleControls
          status={status}
          schedule={publicationSchedule}
          deliveries={deliveries}
          storedDate={storedDate}
          scheduledAt={scheduledAt}
          timeZone={timeZone}
          busy={scheduleBusy || publishing}
          onDateChange={onScheduledAtChange}
          onCancel={onCancelSchedule}
          onRetry={onRetryDelivery}
        />

      </div>

      {/* Action buttons */}
      <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {publishError && (
          <p className="font-nav text-[10px]" style={{ color: 'var(--studio-action-text)' }}>{publishError}</p>
        )}

        {!isPublished && <CrossPostingDialogButton providers={providers} channels={channelMap} onApply={onChannelsChange} />}
        <SourceLinksEditor postId={postId} platforms={sourcePlatforms} links={socialLinks} onChange={onSourceLinkChange} />
        {onPreview && <button type="button" className={studioSecondary} onClick={onPreview}>Предпросмотр</button>}

        {/* Draft-only: show "Save Draft" button */}
        {!isPublished && (
          <button
            onClick={onSave}
            disabled={saveStatus === 'saving' || publishing || scheduleBusy}
            className="font-nav font-bold text-[11px] tracking-[0.06em] uppercase"
            style={{
              background: 'rgba(255,255,255,0.08)',
              color: '#fff',
              border: 'none',
              padding: '10px 16px',
              cursor: 'pointer',
              width: '100%',
            }}
          >
            {status === 'SCHEDULED' ? 'Сохранить' : 'Сохранить черновик'}
          </button>
        )}

        {/* For published posts: "Save"; for drafts: "Publish" / "Schedule" */}
        <button
          onClick={isPublished ? onSave : handlePublish}
          disabled={publishing || scheduleBusy || (!isPublished && !timeZone)}
          className={studioActionClass}
        >
          {isPublished
            ? 'Сохранить'
            : scheduledAt
              ? publicationSchedule ? 'Обновить расписание' : 'Отложить публикацию'
              : publishing
                ? 'Публикация...'
                : 'Опубликовать сейчас'}
        </button>

        <div className="mt-2 border-t border-white/10 pt-3">
          <DeletePostButton postId={postId} title={title} onDeleted={onDeleted} />
        </div>
      </div>
    </ScrollArea>
  )
}
