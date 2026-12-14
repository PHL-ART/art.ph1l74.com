import type { ReactNode } from 'react'
import type { SpecialImageRatio } from '@/entities/post/specialProject'
import styles from './specialProject.module.css'

export function RatingStar() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
    <path d="m12 1.8 3.03 6.15 6.79.99-4.91 4.78 1.16 6.76L12 17.29l-6.07 3.19 1.16-6.76-4.91-4.78 6.79-.99L12 1.8Z" />
  </svg>
}

export function CardTaglines({ items }: { items: string[] }) {
  if (!items.length) return null
  return <div className={styles.taglines}>
    {items.map((item, index) => <span className={styles.tagline} key={index}>
      {item}
    </span>)}
  </div>
}

export function SpecialCardFrame({ compact, imageRatio = '2:3', media, mediaControls, title, description, taglines, links, rating, ratingWatermark }: {
  compact?: boolean
  imageRatio?: SpecialImageRatio
  media?: ReactNode
  mediaControls?: ReactNode
  title?: ReactNode
  description?: ReactNode
  taglines?: ReactNode
  links?: ReactNode
  rating?: ReactNode
  ratingWatermark?: string
}) {
  return (
    <div className={styles.card} data-compact={compact || undefined}>
      {ratingWatermark && <span className={styles.ratingWatermark} data-long={ratingWatermark.length > 4 || undefined}
        role="img" aria-label={`Рейтинг ${ratingWatermark}`}>
        {ratingWatermark}<RatingStar />
      </span>}
      {media && <div className={styles.cardMedia}>
        <div className={styles.cardImage} style={{ aspectRatio: imageRatio.replace(':', '/') }}>{media}</div>
        {mediaControls}
      </div>}
      <div className={styles.cardCopy}>
        {title && <div className={styles.cardTitle}>{title}</div>}
        {description && <div className={styles.cardDescription}>{description}</div>}
        {!compact && taglines}
        {(links || rating || (compact && taglines)) && <div className={styles.cardMeta}>
          {compact && taglines}
          {(links || rating) && <div className={styles.cardFooter}>
            {links && <div className={styles.cardLinks}>{links}</div>}
            {rating && <div className={styles.cardRating}><RatingStar />{rating}</div>}
          </div>}
        </div>}
      </div>
    </div>
  )
}
