'use client'

import { useState } from 'react'
import { mediaImageProps, type GalleryPhoto } from '@/shared/lib/mediaImageProps'
import { Lightbox } from '@/shared/ui/Lightbox'
import type { PhotoCollectionLayout } from '@/entities/post/photoCollection'
import { PhotoCarousel } from './PhotoCarousel'
import { PhotoSlideshow } from './PhotoSlideshow'
import styles from './photoCollection.module.css'

export function PhotoCollectionView({ photos, layout, title, autoplay = true }: {
  photos: GalleryPhoto[]
  layout: PhotoCollectionLayout
  title?: string
  autoplay?: boolean
}) {
  const [index, setIndex] = useState<number | null>(null)
  if (!photos.length) return null
  const name = title?.trim()
  return (
    <>
      {layout === 'carousel' && <PhotoCarousel photos={photos} title={name} onOpen={setIndex} />}
      {layout === 'slideshow' && <PhotoSlideshow key={JSON.stringify(photos.map(photo => photo.src))}
        photos={photos} title={name} onOpen={setIndex} autoplay={autoplay} suspended={index !== null} />}
      {layout === 'grid' && <figure className={styles.collection}>
        <div className={styles.grid}>
          {photos.map((photo, position) => (
            <button type="button" key={position} className={styles.tile} aria-haspopup="dialog"
              aria-label={photo.caption || `Открыть фотографию ${position + 1}`} onClick={() => setIndex(position)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- These bounded variants are served by the Next.js optimizer. */}
              <img {...mediaImageProps(photo, [128, 256, 384], '(max-width: 760px) 23vw, 100px')}
                alt="" loading="lazy" decoding="async" draggable={false} />
            </button>
          ))}
        </div>
      </figure>}
      {index !== null && photos[index] && (
        <Lightbox photos={photos} index={index} onChange={setIndex} onClose={() => setIndex(null)} />
      )}
    </>
  )
}
