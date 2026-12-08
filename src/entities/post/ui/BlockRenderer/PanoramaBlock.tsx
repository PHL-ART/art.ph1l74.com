import type { GalleryPhoto } from '@/shared/lib/mediaImageProps'
import { PhotoClickable } from './PhotoClickable'

export function PanoramaBlock({ photo, index }: { photo: GalleryPhoto; index: number }) {
  return (
    <figure className="-mx-5 md:-mx-12">
      <PhotoClickable photo={photo} index={index} aspect="aspect-[21/9]" sizes="(max-width: 740px) 100vw, 748px" />
      {photo.caption && (
        <figcaption className="mt-2 px-5 md:px-12 font-body text-[13px] text-caption text-center">
          {photo.caption}
        </figcaption>
      )}
    </figure>
  )
}
