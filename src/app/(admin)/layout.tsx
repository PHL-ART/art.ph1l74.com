import type { Metadata } from 'next'
import { ReduxProvider } from '@/shared/store/provider'
import { getMediaBaseUrl } from '@/shared/lib/getPostUrl'
import { MediaBaseProvider } from '@/features/media/ui/MediaBaseProvider'
import { StudioProvider } from '@/shared/ui/StudioProvider'
import '@mantine/core/styles.css'
import '@mantine/dates/styles.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Студия публикаций — PHL·ART',
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-theme="dark" className="studio min-h-screen" style={{ background: '#0e0a0b', color: '#fff' }}>
      <ReduxProvider>
        <StudioProvider><MediaBaseProvider base={getMediaBaseUrl()}>{children}</MediaBaseProvider></StudioProvider>
      </ReduxProvider>
    </div>
  )
}
