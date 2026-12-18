export const TOPS_SLUG = 'tops'
export const TOPS_TITLE = 'ТОПЫ'
export const SECTION_PAGE_SIZE = 12

export function getSectionPage(value?: string): number {
  const page = Number(value)
  return Number.isSafeInteger(page) && page > 0 && (page - 1) * SECTION_PAGE_SIZE <= 2_147_483_647
    ? page
    : 1
}
