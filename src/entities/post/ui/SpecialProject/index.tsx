import Image from 'next/image'
import type { SpecialContent, SpecialProject } from '@/entities/post/specialProject'
import type { PhotoGridBlock } from '@/entities/post/types'
import { BlockRenderer } from '@/entities/post/ui/BlockRenderer'
import { HERO_GRADIENT } from '@/shared/lib/gradients'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { ChapterNavigation } from './ChapterNavigation'
import styles from './specialProject.module.css'

function groupPhotos(blocks: SpecialContent[]): (SpecialContent | PhotoGridBlock)[] {
  const grouped: (SpecialContent | PhotoGridBlock)[] = []
  for (const block of blocks) {
    const previous = grouped.at(-1)
    if (block.type !== 'image' || !block.key) {
      grouped.push(block)
    } else if (previous?.type === 'image' && previous.key) {
      grouped[grouped.length - 1] = {
        type: 'photoGrid', columns: 2,
        photos: [previous, block].map(image => ({ s3Key: image.key, caption: image.caption ?? image.alt })),
      }
    } else if (previous?.type === 'photoGrid') {
      previous.photos.push({ s3Key: block.key, caption: block.caption ?? block.alt })
      previous.columns = 3
    } else {
      grouped.push(block)
    }
  }
  return grouped
}

export function SpecialProjectView({ title, project, coverImageKey, mediaBase, preview = false }: {
  title: string
  project: SpecialProject
  coverImageKey: string | null
  mediaBase: string
  preview?: boolean
}) {
  const original = normalizePublicLink(project.originalUrl)
  const cover = coverImageKey && normalizePublicLink(getMediaUrl(coverImageKey, mediaBase))
  const chapters = project.chapters.map(chapter => ({
    ...chapter, id: `chapter-${chapter.id}`, title: chapter.title.trim() || 'Без названия',
  }))
  return (
    <article className={styles.project} data-preview={preview || undefined}>
      <header className={styles.hero} style={{ backgroundImage: HERO_GRADIENT }}>
        {cover && <Image src={cover} alt="" fill priority={!preview} sizes="(max-width: 640px) 100vw, 1200px"
          unoptimized className="object-cover" />}
        <div className={styles.heroCopy}>
          {original && <a className={styles.original} href={original}>
            Посмотреть оригинал
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M4 12 12 4M5 4h7v7" />
            </svg>
          </a>}
          <h1 className="font-display font-bold lowercase">{title.trim() || 'Без названия'}</h1>
          {project.description.trim() && <p className="font-body">{project.description}</p>}
        </div>
      </header>
      {chapters.length > 0 && <ChapterNavigation chapters={chapters.map(({ id, title }) => ({ id, title }))} />}
      <div className={styles.chapters}>
        {chapters.map(chapter => (
          <section key={chapter.id} id={chapter.id} data-special-chapter className={styles.chapter} aria-labelledby={`${chapter.id}-title`}>
            <h2 id={`${chapter.id}-title`} tabIndex={-1} className="font-display font-bold lowercase">{chapter.title}</h2>
            <div className={`${styles.chapterContent} special-copy`}>
              <BlockRenderer blocks={groupPhotos(chapter.blocks)} mediaBase={mediaBase} />
            </div>
          </section>
        ))}
      </div>
    </article>
  )
}
