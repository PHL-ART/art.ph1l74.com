import type { GalleryPhoto } from '@/shared/lib/mediaImageProps'
import { PhotoClickable } from './PhotoClickable'

export function PhotoBlock({ photo, index }: { photo: GalleryPhoto; index: number }) {
  return (
    <figure>
      <PhotoClickable photo={photo} index={index} />
      {photo.caption && (
        <figcaption className="mt-2 font-body text-[13px] text-caption text-center">
          {photo.caption}
        </figcaption>
      )}
    </figure>
  )
}
