'use client'

import type { PublicationScheduleState } from '@/generated/prisma'

export interface EditorPublicationSchedule {
  state: PublicationScheduleState
  telegram: boolean
  error: string | null
  hasTelegramLink: boolean
}

const telegramState: Partial<Record<PublicationScheduleState, string>> = {
  READY: 'Анонс ожидает отправки',
  SENDING: 'Анонс отправляется',
  SENT: 'Анонс отправлен',
  SKIPPED: 'Ссылка на публикацию уже привязана',
  FAILED: 'Анонс не отправлен',
  UNCERTAIN: 'Проверь канал Telegram. Если анонс вышел, привяжи ссылку в этом редакторе.',
}

export function PublicationScheduleControls({
  status, schedule, storedDate, scheduledAt, timeZone, busy, telegram, telegramAvailable,
  onDateChange, onTelegramChange, onCancel, onRetry,
}: {
  status: string
  schedule: EditorPublicationSchedule | null
  storedDate: string
  scheduledAt: string
  timeZone: string
  busy: boolean
  telegram: boolean
  telegramAvailable: boolean
  onDateChange: (value: string) => void
  onTelegramChange: (value: boolean) => void
  onCancel: () => void
  onRetry: () => void
}) {
  if (status === 'PUBLISHED') {
    if (!schedule?.telegram) return null
    return (
      <section className="flex flex-col gap-2 text-sm text-white/75" aria-label="Статус Telegram">
        <p role="status">
          {schedule.state === 'SENT' && !schedule.hasTelegramLink
            ? 'Анонс отправлен. Публичная ссылка недоступна.'
            : telegramState[schedule.state]}
        </p>
        {schedule.error && <p className="text-red-400">{schedule.error}</p>}
        {schedule.state === 'FAILED' && (
          <button type="button" onClick={onRetry} disabled={busy} className="min-h-10 rounded border border-white/20 px-3">
            Повторить отправку
          </button>
        )}
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-2">
      <label className="font-nav text-[10px] font-bold uppercase tracking-widest text-white/60" htmlFor="publish-at">
        Дата публикации
      </label>
      <input id="publish-at" type="datetime-local" value={scheduledAt} onChange={event => onDateChange(event.target.value)}
        className="w-full rounded border border-white/15 bg-[#151012] px-3 py-2 text-sm text-white [color-scheme:dark]"
        disabled={busy || !timeZone} />
      {timeZone && <p className="text-xs text-white/60">Часовой пояс: {timeZone}</p>}
      {status === 'SCHEDULED' && (
        <>
          <p role="status" className="text-sm text-white/75">
            {schedule && storedDate
              ? `Запланировано на ${storedDate.replace('T', ' ')} · ${schedule.telegram ? 'сайт и Telegram' : 'сайт'}`
              : schedule ? 'Запланировано' : 'Подтверди старое расписание кнопкой «Запланировать»'}
          </p>
          <button type="button" onClick={onCancel} disabled={busy} className="min-h-10 rounded border border-white/20 px-3 text-sm">
            Снять с расписания
          </button>
        </>
      )}
      {scheduledAt && (telegramAvailable || telegram) && (
        <label className="flex items-center gap-2 text-sm text-white/85">
          <input type="checkbox" checked={telegram} disabled={busy} onChange={event => onTelegramChange(event.target.checked)} />
          Отправить анонс в Telegram
        </label>
      )}
    </section>
  )
}
