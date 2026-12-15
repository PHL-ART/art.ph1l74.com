import Image from 'next/image'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { normalizeSpecialCardLink, type SpecialBlock, type SpecialCard } from '@/entities/post/specialProject'
import { CardTaglines, SpecialCardFrame } from './SpecialCardFrame'
import { Tilt } from '@/shared/ui/Tilt'
import styles from './specialProject.module.css'

function Card({ card, mediaBase, compact }: { card: SpecialCard; mediaBase: string; compact?: boolean }) {
  const image = normalizePublicLink(getMediaUrl(card.imageKey, mediaBase))
  const links = card.links.flatMap((link, index) => {
    const href = normalizeSpecialCardLink(link.url)
    return href ? [<a key={index} href={href}>{link.label || new URL(href).hostname}</a>] : []
  })
  return (
    <Tilt><SpecialCardFrame compact={compact} imageRatio={card.imageRatio}
      media={image && <Image src={image} alt="" fill sizes="(max-width: 640px) 42vw, 176px" unoptimized className="object-cover" />}
      title={card.title} description={card.description}
      taglines={card.taglines?.length ? <CardTaglines items={card.taglines} /> : undefined}
      links={links.length ? links : undefined}
      ratingWatermark={!compact ? card.rating : undefined}
      rating={compact && card.rating ? <strong aria-label={`Рейтинг ${card.rating}`}>{card.rating}</strong> : undefined} /></Tilt>
  )
}

export function SpecialBlockView({ block, mediaBase }: { block: SpecialBlock; mediaBase: string }) {
  if (block.type === 'ranking') {
    const items = block.items.filter(item => item.title.trim())
    return <ol className={`${styles.ranking} article-copy`} role="list">
      {items.map((item, index) => <li key={index}>
        <span className={styles.place}>{index + 1}</span><span>{item.title}</span>
      </li>)}
    </ol>
  }
  const items = block.items.filter(card => card.title.trim() || card.imageKey || card.description.trim())
  if (!items.length) return null
  if (block.type === 'card') return <Card card={items[0]} mediaBase={mediaBase} />
  return <div className={`${styles.scrollCards} scrollbar-without-buttons`}
    tabIndex={items.length > 2 ? 0 : undefined} role="group" aria-label="Список карточек">
    {items.map((card, index) => <Card key={index} card={card} mediaBase={mediaBase} compact />)}
  </div>
}
