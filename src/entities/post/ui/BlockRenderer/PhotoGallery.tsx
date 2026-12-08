'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import type { GalleryPhoto } from '@/shared/lib/mediaImageProps'
import { Lightbox } from '@/shared/ui/Lightbox'

const OpenPhotoContext = createContext<(index: number) => void>(() => {})

export function useOpenPhoto() {
  return useContext(OpenPhotoContext)
}

export function PhotoGallery({ photos, children }: { photos: GalleryPhoto[]; children: ReactNode }) {
  const [index, setIndex] = useState<number | null>(null)

  return (
    <OpenPhotoContext.Provider value={setIndex}>
      {children}
      {index !== null && photos[index] && (
        <Lightbox photos={photos} index={index} onChange={setIndex} onClose={() => setIndex(null)} />
      )}
    </OpenPhotoContext.Provider>
  )
}
