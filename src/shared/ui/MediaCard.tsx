import Link from 'next/link'
import { formatDate } from '@/shared/lib/formatDate'
import { cn } from '@/shared/lib/cn'
import { CARD_GRADIENTS } from '@/shared/lib/gradients'
import { CategoryChips } from './CategoryChips'
import { MetaRow } from './MetaRow'
import { PostThumbnail } from './PostThumbnail'

interface MediaCardProps {
  title: string
  slug: string
  coverImageKey?: string | null
  firstPhotoKey?: string | null
  excerpt?: string | null
  publishedAt: Date | null
  categories: { id: string; name: string; slug: string }[]
  tags?: { id: string; name: string; slug: string }[]
  placeholderGradient?: string
  className?: string
}

export function MediaCard({
  title,
  slug,
  coverImageKey,
  firstPhotoKey,
  excerpt,
  publishedAt,
  categories,
  tags = [],
  placeholderGradient = CARD_GRADIENTS[0],
  className,
}: MediaCardProps) {
  const thumbnailKey = coverImageKey ?? firstPhotoKey
  const date = formatDate(publishedAt)

  return (
    <article
      className={cn(
        'group relative overflow-hidden cursor-pointer',
        'bg-[var(--color-card)] transition-transform duration-200 ease-out',
        'focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent motion-safe:hover:-translate-y-[3px] motion-safe:active:scale-[0.98]',
        className,
      )}
    >
      {/* Растянутая ссылка покрывает всю карточку на z-[1] */}
      <Link href={`/post/${slug}`} className="absolute inset-0 z-[1]" aria-label={title} />

      {/* Обложка — без перехвата кликов (клик падает на растянутую ссылку) */}
      <PostThumbnail
        coverImageKey={thumbnailKey}
        title={title}
        placeholderGradient={placeholderGradient}
        className="pointer-events-none"
        height={188}
      />

      {/* Контентный блок: z-[2], интерактивные дети сами перехватывают клики */}
      <div
        className="relative z-[2] flex flex-col gap-[9px] pointer-events-none"
        style={{ padding: '18px 18px 22px' }}
      >
        <CategoryChips
          categories={categories}
          className="pointer-events-auto"
        />

        {/* Заголовок — не ссылка, клик падает на растянутую ссылку */}
        <h3
          className="font-display font-bold lowercase"
          style={{ fontSize: '22px', lineHeight: '1.08', color: 'var(--color-text)' }}
        >
          {title}
        </h3>

        {excerpt && (
          <p
            className="font-body"
            style={{ fontWeight: 400, fontSize: '15px', lineHeight: '1.5', color: 'var(--color-text-muted)' }}
          >
            {excerpt}
          </p>
        )}

        <MetaRow
          date={date}
          tags={tags}
          className="mt-[3px]"
        />
      </div>
    </article>
  )
}
