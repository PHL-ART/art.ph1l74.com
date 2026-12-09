import { expect, it } from 'vitest'
import { slugify } from './slugify'

it.each([
  ['Гродно 2026', 'grodno-2026'],
  ['  Отложенный пост — часть 2!  ', 'otlozhennyy-post-chast-2'],
  ['Déjà vu / Минск', 'deja-vu-minsk'],
])('turns %s into a URL slug', (title, expected) => {
  expect(slugify(title)).toBe(expected)
})
