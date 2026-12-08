export interface GalleryPhoto {
  src: string
  caption?: string
  optimized: boolean
}

export function mediaImageProps(photo: GalleryPhoto, widths: number[], sizes: string) {
  if (!photo.optimized) return { src: photo.src }
  const variant = (width: number) => `/_next/image?url=${encodeURIComponent(photo.src)}&w=${width}&q=75`
  return {
    src: variant(widths[widths.length - 1]),
    srcSet: widths.map(width => `${variant(width)} ${width}w`).join(', '),
    sizes,
  }
}
