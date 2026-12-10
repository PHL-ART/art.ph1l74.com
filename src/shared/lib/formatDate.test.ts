import { expect, it } from 'vitest'
import { formatDate } from './formatDate'

it('shows the Moscow publication day across UTC day and year boundaries', () => {
  expect(formatDate('2018-05-08T21:07:06.000Z')).toBe('9 мая 2018')
  expect(formatDate('2020-12-31T21:00:00.000Z')).toBe('1 января 2021')
})
