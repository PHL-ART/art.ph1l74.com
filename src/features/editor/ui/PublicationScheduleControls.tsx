'use client'

import { ScheduleDatePicker } from './ScheduleDatePicker'
import type { PublicationScheduleState } from '@/generated/prisma'

export interface EditorPublicationSchedule {
  state: PublicationScheduleState
  channels: string[]
  error?: string | null
}

export interface EditorDelivery {
  slug: string
  name: string
  state: PublicationScheduleState
  error: string | null
  url: string | null
}

const deliveryLabel: Partial<Record<PublicationScheduleState, string>> = {
  READY: 'Ожидает отправки',
  SENDING: 'Отправляется',
  SENT: 'Опубликовано',
  SKIPPED: 'Публикация уже учтена',
  FAILED: 'Отправка отклонена',
  UNCERTAIN: 'Требуется ручная проверка',
}

export function PublicationScheduleControls({
  status, schedule, deliveries, storedDate, scheduledAt, timeZone, busy,
  onDateChange, onCancel, onRetry,
}: {
  status: string
  schedule: EditorPublicationSchedule | null
  deliveries: EditorDelivery[]
  storedDate: string
  scheduledAt: string
  timeZone: string
  busy: boolean
  onDateChange: (value: string) => void
  onCancel: () => void
  onRetry: (slug: string) => void
}) {
  if (status === 'PUBLISHED') {
    if (!deliveries.length) return null
    return (
      <section className="flex flex-col gap-2 text-sm text-white/75" aria-label="Результаты публикации">
        {deliveries.map(({ slug, name, state, error, url }) => (
          <div key={slug} className="rounded border border-white/15 p-3">
            <p role="status">{name} · {deliveryLabel[state]}</p>
            {url && <a className="underline" href={url} target="_blank" rel="noopener noreferrer">Открыть публикацию</a>}
            {(state === 'SENT' || state === 'SKIPPED') && !url && <p>Ссылку можно привязать вручную.</p>}
            {state === 'UNCERTAIN' && <p>Проверьте площадку и привяжите ссылку, если запись вышла.</p>}
            {error && <p className="text-[var(--studio-action-text)]">{error}</p>}
            {state === 'FAILED' && (
              <button type="button" onClick={() => onRetry(slug)} disabled={busy}
                aria-label={`Повторить отправку в ${name}`} className="mt-2 min-h-10 rounded border border-white/20 px-3">
                Повторить отправку
              </button>
            )}
          </div>
        ))}
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-2">
      <label className="font-nav text-[10px] font-bold uppercase tracking-widest text-white/60" htmlFor="publish-at">
        Дата публикации
      </label>
      <ScheduleDatePicker value={scheduledAt} onChange={onDateChange} disabled={busy || !timeZone} />
      {timeZone && <p className="text-xs text-white/60">Часовой пояс {timeZone}</p>}
      {status === 'SCHEDULED' && (
        <>
          <p role="status" className="text-sm text-white/75">
            {schedule?.state === 'FAILED'
              ? schedule.error ?? 'Публикация по расписанию не состоялась'
              : schedule && storedDate
              ? `Запланировано на ${storedDate.replace('T', ' ')}${schedule.channels.length ? '' : ' · только сайт'}`
              : schedule ? 'Запланировано' : 'Подтверди старое расписание кнопкой «Отложить публикацию»'}
          </p>
          <button type="button" onClick={onCancel} disabled={busy} className="min-h-10 rounded border border-white/20 px-3 text-sm">
            Снять с расписания
          </button>
        </>
      )}
    </section>
  )
}
