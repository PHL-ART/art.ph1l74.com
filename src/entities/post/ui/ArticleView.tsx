import Image from 'next/image'
import { BlockRenderer } from './BlockRenderer'
import { SocialLinks } from '@/shared/ui/SocialLinks'
import { CategoryChips } from '@/shared/ui/CategoryChips'
import { MetaRow } from '@/shared/ui/MetaRow'
import { articleFont } from '@/shared/lib/articleFont'
import { formatDate } from '@/shared/lib/formatDate'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import type { RelatedPost } from '../relatedPosts'
import { RelatedPosts } from './RelatedPosts'

export interface ArticleViewProps {
  title: string
  coverImageKey: string | null
  publishedAt: Date | string | null
  categories: Parameters<typeof CategoryChips>[0]['categories']
  tags: NonNullable<Parameters<typeof MetaRow>[0]['tags']>
  socialLinks: Parameters<typeof SocialLinks>[0]['links']
  blocks: Parameters<typeof BlockRenderer>[0]['blocks']
  mediaBase: string
  preview?: boolean
  relatedPosts?: RelatedPost[]
}

export function ArticleView({ title, coverImageKey, publishedAt, categories, tags, socialLinks, blocks, mediaBase, preview, relatedPosts }: ArticleViewProps) {
  const date = formatDate(publishedAt)
  const cover = coverImageKey && getMediaUrl(coverImageKey, mediaBase)
  return (
    <article className={articleFont.variable}>
      {/* ── Герой с обложкой (только если есть coverImageKey) ────── */}
      {cover && (
        <div
          className="relative w-full overflow-hidden"
          style={{ height: 'clamp(200px, 28vh, 340px)' }}
        >
          <Image
            src={cover}
            alt={title}
            fill
            priority={!preview}
            className="object-cover"
            sizes="100vw"
          />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to bottom, transparent 30%, var(--color-bg) 100%)' }}
          />
        </div>
      )}

      {/* ── Шапка поста ─────────────────────────────────────────── */}
      <div className="mx-auto max-w-[48rem] px-5 pb-12 md:px-10 md:pb-16">
        <header style={{ marginTop: cover ? '-32px' : '48px', position: 'relative', zIndex: 1 }}>
          <CategoryChips
            categories={categories}
            size="large"
            className="mb-[16px]"
          />

          <h1
            className="font-display font-bold lowercase"
            style={{
              fontSize: 'clamp(32px, 3.6vw, 54px)',
              lineHeight: '1.0',
              letterSpacing: '-0.015em',
              color: 'var(--color-text)',
              margin: '0 0 20px',
            }}
          >
            {title}
          </h1>

          <MetaRow
            date={date}
            tags={tags}
            color="var(--color-caption)"
            className="mb-[48px] text-[12px]"
          />
        </header>

        {/* ── Тело поста ────────────────────────────────────────── */}
        <BlockRenderer blocks={blocks} mediaBase={mediaBase} />

        {/* ── Социальные ссылки ─────────────────────────────────── */}
        <SocialLinks links={socialLinks} />
        {relatedPosts && <RelatedPosts posts={relatedPosts} mediaBase={mediaBase} />}
      </div>
    </article>
  )
}
