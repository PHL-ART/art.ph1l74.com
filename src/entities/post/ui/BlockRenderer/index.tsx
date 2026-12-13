import type { Block } from '@/entities/post/types'
import { TextBlock } from './TextBlock'
import { PhotoBlock } from './PhotoBlock'
import { PhotoGridBlock } from './PhotoGridBlock'
import { PanoramaBlock } from './PanoramaBlock'
import { EmbedBlock } from './EmbedBlock'
import { QuoteBlock } from './QuoteBlock'
import { HeadingBlock } from './HeadingBlock'
import { PhotoGallery } from './PhotoGallery'
import { getPostUrl } from '@/shared/lib/getPostUrl'
import type { GalleryPhoto } from '@/shared/lib/mediaImageProps'
import { normalizePublicLink } from '@/shared/lib/publicLink'

type AnyBlock = Block | { type: 'image'; key: string; alt?: string; caption?: string }

export function BlockRenderer({ blocks }: { blocks: AnyBlock[] }) {
  const photos: GalleryPhoto[] = []
  function addPhoto(key: string, caption?: string): GalleryPhoto | null {
    if (!key?.trim()) return null
    const src = normalizePublicLink(getPostUrl(key))
    if (!src) return null
    const url = new URL(src)
    const optimized = url.protocol === 'https:' && ['firsts3.ru', process.env.S3_ENDPOINT].includes(url.hostname)
    const photo = { src, caption, optimized }
    photos.push(photo)
    return photo
  }

  const content = blocks.map((block, i) => {
    const index = photos.length
    switch (block.type) {
      case 'text':      return <div key={i} className={i > 0 && blocks[i - 1].type === 'text' ? '-mt-2' : undefined}><TextBlock {...block} /></div>
      case 'photo':
      case 'image':
      case 'panorama': {
        const photo = block.type === 'image' ? addPhoto(block.key, block.caption ?? block.alt) : addPhoto(block.s3Key, block.caption)
        if (!photo) return null
        const Picture = block.type === 'panorama' ? PanoramaBlock : PhotoBlock
        return <Picture key={i} index={index} photo={photo} />
      }
      case 'photoGrid': {
        const gridPhotos = block.photos.map(photo => addPhoto(photo.s3Key, photo.caption))
          .filter((photo): photo is GalleryPhoto => photo !== null)
        return gridPhotos.length > 0 && <PhotoGridBlock key={i} startIndex={index} columns={block.columns} photos={gridPhotos} />
      }
      case 'embed':     return <EmbedBlock     key={i} {...block} />
      case 'quote':     return <QuoteBlock     key={i} {...block} />
      case 'heading':   return <HeadingBlock   key={i} {...block} />
    }
  })

  return <PhotoGallery photos={photos}><div className="flex flex-col gap-6">{content}</div></PhotoGallery>
}
