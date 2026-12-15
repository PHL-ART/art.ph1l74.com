'use client'

import { DatePickerInput, TimeInput } from '@mantine/dates'
import { useState } from 'react'

const dayFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'full' })
const pad = (value: number) => String(value).padStart(2, '0')
const localDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function ScheduleDatePicker({ value, onChange, disabled }: {
  value: string
  onChange: (value: string) => void
  disabled: boolean
}) {
  const [day, time] = value.split('T')
  const [timeDraft, setTimeDraft] = useState<{ value: string; time: string } | null>(null)
  const now = new Date()
  const today = localDay(now)

  function selectDay(next: string | null) {
    setTimeDraft(null)
    if (!next) { onChange(''); return }
    const nextHour = new Date(now.getTime() + 60 * 60 * 1000)
    const defaultTime = next === today
      ? localDay(nextHour) === today ? `${pad(nextHour.getHours())}:${pad(nextHour.getMinutes())}` : '23:59'
      : '12:00'
    // Редактор сохраняет локальные дату и время. При выборе дня не переводим их в UTC.
    onChange(`${next}T${time || defaultTime}`)
  }

  return <div className="grid gap-2">
    <DatePickerInput id="publish-at" placeholder="Выбрать дату" valueFormat="D MMM YYYY"
      value={day || null} onChange={selectDay} disabled={disabled} clearable highlightToday
      clearButtonProps={{ 'aria-label': 'Очистить дату публикации' }}
      ariaLabels={{ previousMonth: 'Предыдущий месяц', nextMonth: 'Следующий месяц' }}
      getDayAriaLabel={date => dayFormat.format(new Date(`${date}T12:00`))}
      excludeDate={date => date < today && date !== day} />
    {day && <TimeInput label="Время" disabled={disabled}
      value={timeDraft?.value === value ? timeDraft.time : time ?? ''}
      onBlur={() => setTimeDraft(null)}
      onChange={event => {
        const next = event.currentTarget.value
        if (next) { setTimeDraft(null); onChange(`${day}T${next}`) }
        else setTimeDraft({ value, time: '' })
      }} />}
  </div>
}
