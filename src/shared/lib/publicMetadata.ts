import type { Metadata } from 'next'

export const SITE_NAME = 'PHL·ART'
export const SITE_DESCRIPTION = 'Русскоязычный журнал о фотографии, кино и подкастах'
export const PREVIEW_IMAGE_SIZE = { width: 1200, height: 630 }

export function getPublicUrl(path: string): URL {
  return new URL(path, process.env.NEXT_PUBLIC_SITE_URL || 'https://art.ph1l74.com')
}

export function getGeneratedPreviewImage(title: string, category?: string, coverImageKey?: string | null) {
  const url = getPublicUrl('/api/og')
  url.searchParams.set('v', '2')
  url.searchParams.set('title', title)
  if (category) url.searchParams.set('category', category)
  if (coverImageKey) url.searchParams.set('cover', coverImageKey)
  return { url, alt: title, ...PREVIEW_IMAGE_SIZE }
}

export function getWebsiteMetadata(path: string, title: string, description: string): Metadata {
  const url = getPublicUrl(path)
  const image = getGeneratedPreviewImage(title)
  const pageTitle = title === SITE_NAME ? title : `${title} — ${SITE_NAME}`

  return {
    title: pageTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      title: pageTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: 'ru_RU',
      images: [image],
    },
    twitter: { card: 'summary_large_image', title: pageTitle, description, images: [image] },
  }
}
