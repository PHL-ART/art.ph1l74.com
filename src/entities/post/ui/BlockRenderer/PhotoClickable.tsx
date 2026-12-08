'use client'

import { mediaImageProps, type GalleryPhoto } from '@/shared/lib/mediaImageProps'
import { useOpenPhoto } from './PhotoGallery'

interface Props {
  photo: GalleryPhoto
  index: number
  aspect?: string
  sizes?: string
}

export function PhotoClickable({ photo, index, aspect = 'aspect-[3/2]', sizes = '(max-width: 740px) calc(100vw - 88px), 652px' }: Props) {
  const openPhoto = useOpenPhoto()

  return (
    <button
      type="button"
      className={`relative block w-full ${aspect} overflow-hidden rounded-[2px] cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
      aria-haspopup="dialog"
      aria-label={photo.caption ? `Открыть фотографию — ${photo.caption}` : `Открыть фотографию ${index + 1}`}
      onClick={() => openPhoto(index)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- These bounded variants are served by the Next.js optimizer. */}
      <img {...mediaImageProps(photo, [384, 640, 750, 1080], sizes)}
        alt={photo.caption ?? ''} loading="lazy" decoding="async"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
    </button>
  )
}
