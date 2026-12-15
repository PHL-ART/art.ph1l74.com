'use client'

import { ScrollArea } from '@mantine/core'

import type { SpecialChapter, SpecialProject } from '@/entities/post/specialProject'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { specialAction, specialInput } from './specialControls'
import { SortableGrip, useSortableRows } from './SortableGrip'

interface Props {
  project: SpecialProject
  title: string
  cover: string | null
  chapterId: string | null
  onTitle: (value: string) => void
  onDetails: (patch: Partial<Pick<SpecialProject, 'description' | 'originalUrl'>>) => void
  onChooseCover: () => void
  onRemoveCover: () => void
  onSelect: (id: string) => void
  onAdd: () => void
  onMove: (id: string, index: number) => void
  onDelete: (chapter: SpecialChapter) => void
  onUndo: (() => void) | null
  onPreview: () => void
}

export function SpecialProjectSidebar(props: Props) {
  const { project, title, cover, chapterId } = props
  const mediaBase = useMediaBaseUrl()
  const { list, dropIndex, grip } = useSortableRows<HTMLOListElement>((from, to) => props.onMove(project.chapters[from].id, to))

  return (
    <ScrollArea type="auto" offsetScrollbars="present" scrollbars="y" component="aside" aria-label="Спецпроект"
      className="shrink-0 border-white/10 bg-[#0a0708] lg:w-[245px] lg:border-r">
      <div className="p-4">
      <details className="border-b border-white/10 pb-3">
        <summary className="cursor-pointer font-nav text-[11px] font-bold uppercase">Параметры выпуска</summary>
        <div className="mt-3 grid gap-2 text-sm">
          <label>Название <input className={specialInput} value={title} onChange={event => props.onTitle(event.target.value)} /></label>
          <label>Описание <textarea className={specialInput} rows={3} value={project.description} onChange={event => props.onDetails({ description: event.target.value })} /></label>
          <label>Ссылка на оригинал <input className={specialInput} type="url" value={project.originalUrl} onChange={event => props.onDetails({ originalUrl: event.target.value })} /></label>
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="aspect-video w-full object-cover" alt="Обложка выпуска" src={getMediaUrl(cover, mediaBase)} />
          )}
          <div className="flex flex-wrap gap-1">
            <button type="button" className={specialAction} onClick={props.onChooseCover}>{cover ? 'Заменить обложку' : 'Выбрать обложку'}</button>
            {cover && <button type="button" className={specialAction} onClick={props.onRemoveCover}>Убрать</button>}
          </div>
        </div>
      </details>
      <details className="py-3" open>
        <summary className="cursor-pointer font-nav text-[11px] font-bold uppercase">Главы</summary>
        <ol ref={list} className="my-2 grid gap-1">
          {project.chapters.map((chapter, index) => (
            <li key={chapter.id} className={`grid grid-cols-[minmax(0,1fr)_auto] border ${dropIndex === index
              ? 'border-[var(--studio-action)]' : 'border-transparent'}`}>
              <button type="button" aria-pressed={chapterId === chapter.id}
                className="min-w-0 break-words px-2 py-2 text-left text-sm aria-pressed:bg-[var(--studio-panel)]"
                onClick={() => props.onSelect(chapter.id)}>{chapter.title.trim() || 'Без названия'}</button>
              <SortableGrip label={`Переместить главу «${chapter.title}»`} events={grip(index)} />
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-1">
          <button type="button" className={specialAction} onClick={props.onAdd}>Добавить главу</button>
          {project.chapters.find(chapter => chapter.id === chapterId) && (
            <button type="button" className={specialAction} onClick={() => {
              const active = project.chapters.find(chapter => chapter.id === chapterId)
              if (active) props.onDelete(active)
            }}>Удалить главу</button>
          )}
          {props.onUndo && <button type="button" className={specialAction} onClick={props.onUndo}>Вернуть удалённую главу</button>}
        </div>
      </details>
      <button type="button" className={specialAction} onClick={props.onPreview}>Предпросмотр</button>
      </div>
    </ScrollArea>
  )
}
