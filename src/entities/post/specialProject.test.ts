import { describe, expect, it } from 'vitest'
import { extractPostText } from '@/features/crossposting/content'
import { specialBlocksToHtml, tiptapToSpecialBlocks } from '@/features/editor/lib/specialConverter'
import { extractPhotoKeys } from '@/shared/lib/extractFirstPhoto'
import { extractLead } from '@/shared/lib/extractLead'
import { newSpecialCard, newSpecialProject, readPostBlocks, readSpecialProject, specialPublicationError, type SpecialProject } from './specialProject'

const card = { ...newSpecialCard(), title: 'mid90s', imageKey: 'posters/mid90s.jpg', rating: '8/10',
  imageRatio: '1:1' as const, taglines: ['Skate', 'Coming of age'] }
const project: SpecialProject = {
  ...newSpecialProject(),
  description: 'Музыка и кино',
  chapters: [
    { id: 'music', title: 'Музыка', blocks: [{ type: 'ranking', items: [{ place: '4–6', title: 'Трек', value: '54' }] }] },
    { id: 'film', title: 'Кино', blocks: [{ type: 'image', key: 'films/still.jpg' }, { type: 'cards', items: [card] }] },
  ],
}

describe('special project document', () => {
  it('uses the row order for ranks and preserves images and cards for previews and delivery', () => {
    expect(specialPublicationError('TOP 2019', project)).toBeNull()
    expect(extractLead(project)).toBe('Музыка и кино')
    expect(extractPostText(project)).toBe('Музыка и кино\n\nМузыка\n\n1. Трек\n\nКино\n\nmid90s — 8/10')
    expect(extractPhotoKeys(project)).toEqual(['films/still.jpg', 'posters/mid90s.jpg'])
    expect(extractPhotoKeys(project, 1)).toEqual(['films/still.jpg'])
  })

  it('allows empty drafts and rejects invalid chapters and public links', () => {
    expect(readSpecialProject(newSpecialProject())).not.toBeNull()
    expect(specialPublicationError('TOP 2019', newSpecialProject())).toMatch(/главу/)
    expect(readSpecialProject({ ...project, chapters: [project.chapters[0], project.chapters[0]] })).toBeNull()
    expect(specialPublicationError('TOP 2019', { ...project, originalUrl: 'javascript:alert(1)' })).toMatch(/ссылку/)
  })

  it('preserves ordinary array and object bodies', () => {
    const blocks = [{ type: 'text', html: '<p>Статья</p>' }]
    expect(readPostBlocks(blocks)).toBe(blocks)
    expect(readPostBlocks({ blocks })).toBe(blocks)
    expect(extractPostText({ blocks })).toBe('Статья')
  })

  it('round-trips legacy rank fields and all card fields through the editor', () => {
    const ranking = project.chapters[0].blocks[0]
    const cards = project.chapters[1].blocks[1]
    const html = specialBlocksToHtml([ranking, cards], '')
    const values = Array.from(html.matchAll(/data-special-block="([^"]+)"/g), match => JSON.parse(decodeURIComponent(match[1])))
    expect(values).toEqual([ranking, cards])
    expect(tiptapToSpecialBlocks({
      type: 'doc',
      content: [{ type: 'specialBlock', attrs: { block: values[0] } }, { type: 'specialBlock', attrs: { block: values[1] } }],
    })).toEqual([ranking, cards])
  })

  it('accepts title-only ranking rows in newly edited drafts', () => {
    const body = { ...project, chapters: [{ id: 'list', title: 'Список', blocks: [
      { type: 'ranking', items: [{ title: 'Вторая' }, { title: '' }, { title: 'Первая' }] },
    ] }] }
    expect(readSpecialProject(body)).not.toBeNull()
    expect(extractPostText(body)).toContain('1. Вторая\n\n2. Первая')
  })
})
