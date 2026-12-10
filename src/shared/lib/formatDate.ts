const publicationDateFormat = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Moscow',
})

export function formatDate(date: Date | string | null | undefined): string | null {
  if (!date) return null
  return publicationDateFormat.formatToParts(new Date(date))
    .filter(part => part.type === 'day' || part.type === 'month' || part.type === 'year')
    .map(part => part.value)
    .join(' ')
}
