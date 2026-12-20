import type { Viewport } from 'next'
import { Header } from '@/shared/ui/Header'
import { Footer } from '@/shared/ui/Footer'
import { getPublicCategories } from '@/entities/category/queries'
import { AudioPlayerProvider } from '@/features/audio/ui/AudioPlayerProvider'
import { PublicArticleNavigation } from '@/shared/ui/PublicArticleNavigation'

export const viewport: Viewport = { viewportFit: 'cover' }

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const categories = await getPublicCategories()
  return (
    <AudioPlayerProvider dock>
      <Header categories={categories} />
      <PublicArticleNavigation categorySlugs={categories.map(category => category.slug)}>
        {children}
      </PublicArticleNavigation>
      <Footer />
    </AudioPlayerProvider>
  )
}
