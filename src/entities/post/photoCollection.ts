export const photoCollectionLabels = {
  carousel: 'Карусель',
  grid: 'Галерея-сетка',
  slideshow: 'Слайдшоу',
} as const

export type PhotoCollectionLayout = keyof typeof photoCollectionLabels

export type PhotoCollection = {
  type: 'photoCollection'
  layout: PhotoCollectionLayout
  title?: string
  photos: { key: string; caption?: string }[]
}

export function isPhotoCollection(value: unknown): value is PhotoCollection {
  if (!value || typeof value !== 'object') return false
  const { type, layout, title, photos } = value as Partial<PhotoCollection>
  return type === 'photoCollection' && typeof layout === 'string' &&
    Object.prototype.hasOwnProperty.call(photoCollectionLabels, layout) &&
    (title === undefined || typeof title === 'string') &&
    Array.isArray(photos) && photos.length > 0 && photos.every(photo =>
      photo && typeof photo.key === 'string' && photo.key.trim() &&
      (photo.caption === undefined || typeof photo.caption === 'string'))
}
