export const dynamic = 'force-dynamic'

import Link from 'next/link'
import Image from 'next/image'
import { getFeaturedPost, getRecentPosts } from '@/entities/post/queries'
import { MediaCard } from '@/shared/ui'
import { getPostUrl } from '@/shared/lib/getPostUrl'
import { formatDate } from '@/shared/lib/formatDate'
import { extractLead } from '@/shared/lib/extractLead'
import { CategoryChips } from '@/shared/ui/CategoryChips'
import { MetaRow } from '@/shared/ui/MetaRow'
import { CARD_GRADIENTS, HERO_GRADIENT } from '@/shared/lib/gradients'
import { extractFirstPhotoKey } from '@/shared/lib/extractFirstPhoto'
import { getWebsiteMetadata, SITE_DESCRIPTION, SITE_NAME } from '@/shared/lib/publicMetadata'

export const revalidate = 60
export const metadata = getWebsiteMetadata('/', SITE_NAME, SITE_DESCRIPTION)

export default async function HomePage() {
  const [featured, recent] = await Promise.all([getFeaturedPost(), getRecentPosts(12)])
  const heroExcerpt = featured ? extractLead(featured.body) : null
  const heroImageKey = featured?.coverImageKey ?? (featured ? extractFirstPhotoKey(featured.body) : null)

  return (
    <div style={{ background: 'var(--color-bg)' }}>

      {/* ── Герой с избранным материалом ─────────────────────────────── */}
      {featured && (
        <section>
          <div
            className="group relative overflow-hidden"
            style={{ minHeight: 'clamp(420px, 52vh, 580px)' }}
          >
            {/* Обложка или градиент-фон */}
            {heroImageKey ? (
              <Image
                src={getPostUrl(heroImageKey)}
                alt={featured.title}
                fill
                priority
                className="object-cover"
                sizes="100vw"
              />
            ) : (
              <div className="absolute inset-0" style={{ background: HERO_GRADIENT }} />
            )}

            {/* Затемняющий градиент снизу */}
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(to top, rgba(14,10,11,0.96), rgba(14,10,11,0.7) 32%, transparent 76%)',
              }}
            />

            {/* Растянутая ссылка для перехода к посту */}
            <Link
              href={`/post/${featured.slug}`}
              className="absolute inset-0 z-[1]"
              aria-label={featured.title}
            />

            {/* Текст внизу герой-блока */}
            <div
              className="absolute bottom-0 left-0 right-0 pointer-events-none z-[2] px-5 pb-7 md:px-11 md:pb-9"
            >
              <CategoryChips
                categories={featured.categories}
                size="large"
                className="pointer-events-auto mb-[14px]"
              />

              {/* Заголовок — не ссылка, клик перехватывается растянутой ссылкой */}
              <h1
                className="font-display font-bold lowercase"
                style={{
                  fontSize: 'clamp(30px, 3.8vw, 58px)',
                  lineHeight: '1.0',
                  letterSpacing: '-0.015em',
                  color: 'oklch(98% 0.005 15)',
                  margin: '0 0 14px',
                }}
              >
                {featured.title}
              </h1>

              {heroExcerpt && (
                <p
                  className="font-body hidden md:block"
                  style={{
                    fontWeight: 300,
                    fontSize: '17px',
                    lineHeight: '1.65',
                    color: 'rgba(255,255,255,0.7)',
                    marginBottom: '14px',
                    maxWidth: '52ch',
                  }}
                >
                  {heroExcerpt}
                </p>
              )}

              <MetaRow
                date={featured.publishedAt ? formatDate(featured.publishedAt) : undefined}
                tags={featured.tags}
                color="rgba(255,255,255,0.76)"
                className="pointer-events-auto"
              />
            </div>
          </div>
        </section>
      )}

      {/* ── Последние материалы ───────────────────────────────────────── */}
      {recent.length > 0 && (
        <section>
          <div
            className="flex items-baseline justify-between px-5 md:px-11"
            style={{ paddingTop: '8px', paddingBottom: '20px' }}
          >
            <h2
              className="font-display font-bold lowercase"
              style={{ margin: '20px 0 0', fontSize: 'clamp(22px, 3vw, 30px)', letterSpacing: '-0.01em', color: 'var(--color-text)' }}
            >
              последние материалы
            </h2>
            <Link
              href="/posts"
              className="font-nav font-semibold text-[13px] tracking-[0.06em] uppercase flex-shrink-0"
              style={{ color: 'var(--color-accent)', marginTop: '20px' }}
            >
              все →
            </Link>
          </div>

          {/* Mobile: 1 колонка. Desktop: 3 колонки */}
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 px-5 md:px-11"
            style={{ gap: '16px', paddingBottom: '52px' }}
          >
            {recent.map((post, i) => (
              <MediaCard
                key={post.id}
                title={post.title}
                slug={post.slug}
                coverImageKey={post.coverImageKey}
                firstPhotoKey={extractFirstPhotoKey(post.body)}
                publishedAt={post.publishedAt}
                categories={post.categories}
                tags={post.tags}
                placeholderGradient={CARD_GRADIENTS[i % CARD_GRADIENTS.length]}
              />
            ))}
          </div>
        </section>
      )}

      {!featured && recent.length === 0 && (
        <div className="text-center" style={{ padding: '128px 20px' }}>
          <p className="font-nav font-medium text-[13px] tracking-[0.06em] uppercase" style={{ color: 'var(--color-caption)' }}>
            Публикации появятся здесь
          </p>
        </div>
      )}
    </div>
  )
}
