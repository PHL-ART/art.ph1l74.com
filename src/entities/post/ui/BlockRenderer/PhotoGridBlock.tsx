import type { GalleryPhoto } from '@/shared/lib/mediaImageProps'
import { PhotoClickable } from './PhotoClickable'

export function PhotoGridBlock({
  columns,
  photos,
  startIndex,
}: {
  columns: 2 | 3
  photos: GalleryPhoto[]
  startIndex: number
}) {
  const sizes = columns === 2 ? '(max-width: 740px) 45vw, 322px' : '(max-width: 740px) 30vw, 212px'
  return (
    <div className={`grid gap-2 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {photos.map((photo, i) => (
        <figure key={i}>
          <PhotoClickable photo={photo} index={startIndex + i} aspect="aspect-[2/3]" sizes={sizes} />
          {photo.caption && (
            <figcaption className="mt-1 font-body text-[11px] text-caption text-center">
              {photo.caption}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  )
}
