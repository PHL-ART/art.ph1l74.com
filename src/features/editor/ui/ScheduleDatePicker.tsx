'use client'

import { useState } from 'react'

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const monthFormat = new Intl.DateTimeFormat('ru', { month: 'long', year: 'numeric' })
const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'medium' })
const dayFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'full' })
const pad = (value: number) => String(value).padStart(2, '0')
const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function ScheduleDatePicker({ value, onChange, disabled }: {
  value: string
  onChange: (value: string) => void
  disabled: boolean
}) {
  const [month, setMonth] = useState<Date | null>(null)
  const [day, time] = value.split('T')
  const now = new Date()
  const today = dayKey(now)
  const selected = day ? new Date(`${day}T12:00`) : null
  const shown = month ?? selected ?? now
  const year = shown.getFullYear()
  const monthIndex = shown.getMonth()
  const first = new Date(year, monthIndex, 1)
  const offset = (first.getDay() + 6) % 7
  const count = new Date(year, monthIndex + 1, 0).getDate()

  function selectDay(key: string) {
    const nextHour = new Date(now.getTime() + 60 * 60 * 1000)
    const defaultTime = key === today && dayKey(nextHour) === today
      ? `${pad(nextHour.getHours())}:${pad(nextHour.getMinutes())}`
      : key === today ? '23:59' : '12:00'
    onChange(`${key}T${time || defaultTime}`)
  }

  return (
    <div>
      <button id="publish-at" type="button" disabled={disabled} aria-expanded={month !== null}
        className="flex min-h-11 w-full items-center justify-between border border-white/15 bg-white/[0.04] px-3 text-left text-sm disabled:opacity-50"
        onClick={() => setMonth(month ? null : new Date(shown.getFullYear(), shown.getMonth(), 1))}>
        {selected ? `${dateFormat.format(selected)} · ${time}` : 'Выбрать дату и время'}
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M4 6h16v15H4zM8 3v6m8-6v6M4 11h16" />
        </svg>
      </button>
      {month && (
        <fieldset disabled={disabled} className="mt-1 min-w-0 border border-white/15 bg-[#151012] p-3"
          onKeyDown={event => {
            if (event.key === 'Escape') {
              setMonth(null)
              document.getElementById('publish-at')?.focus()
            }
          }}>
          <div className="mb-2 flex items-center justify-between gap-1">
            <button type="button" aria-label="Предыдущий месяц" className="min-h-9 min-w-8 hover:bg-white/10"
              onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}>‹</button>
            <span aria-live="polite" className="text-center font-display text-sm font-bold capitalize">{monthFormat.format(first)}</span>
            <button type="button" aria-label="Следующий месяц" className="min-h-9 min-w-8 hover:bg-white/10"
              onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}>›</button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {weekdays.map(name => <span key={name} className="py-1 text-[10px] text-white/55">{name}</span>)}
            {Array.from({ length: offset }, (_, index) => <span key={`space-${index}`} />)}
            {Array.from({ length: count }, (_, index) => {
              const date = new Date(year, monthIndex, index + 1)
              const key = dayKey(date)
              return (
                <button key={key} type="button" aria-label={dayFormat.format(date)} aria-pressed={key === day}
                  aria-current={key === today ? 'date' : undefined} disabled={key < today && key !== day}
                  onClick={() => selectDay(key)}
                  className={`min-h-8 border border-transparent text-xs tabular-nums disabled:opacity-25 ${key === day ? 'bg-[#ff3b30] font-bold text-white' : 'hover:bg-white/10'} ${key === today && key !== day ? '!border-white/30' : ''}`}>
                  {index + 1}
                </button>
              )
            })}
          </div>
          {day && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <label className="flex items-center gap-2 text-xs text-white/75">Время
                <input type="time" required value={time ?? ''} className="min-h-9 border border-white/15 bg-white/5 px-2 text-white [color-scheme:dark]"
                  onChange={event => { if (event.target.value) onChange(`${day}T${event.target.value}`) }} />
              </label>
              <button type="button" className="min-h-9 text-xs text-white/65 underline" onClick={() => onChange('')}>Очистить</button>
            </div>
          )}
        </fieldset>
      )}
    </div>
  )
}
