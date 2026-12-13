import { ServiceIcon } from './ServiceIcon'
import type { SocialLinkPurpose } from '@/generated/prisma'
import { normalizePublicLink } from '@/shared/lib/publicLink'

interface SocialLinkItem {
  id: string
  url: string
  purpose?: SocialLinkPurpose | null
  social: { id: string; name: string; iconUrl: string | null }
}

export function SocialLinks({ links }: { links: SocialLinkItem[] }) {
  const publicLinks = links.flatMap(link => {
    const url = normalizePublicLink(link.url)
    return url ? [{ ...link, url }] : []
  })
  if (publicLinks.length === 0) return null
  return (
    <aside className="mt-12 pt-8 border-t border-hairline" aria-label="Можно посмотреть и тут">
      <p className="font-nav uppercase tracking-widest text-[11px] text-caption mb-4">Можно посмотреть и тут</p>
      <ul className="flex flex-wrap gap-3">
        {publicLinks.map(({ id, url, social }) => (
          <li key={id}>
            <a href={url} target="_blank" rel="noopener noreferrer"
              aria-label={social.name} title={social.name} className="inline-flex size-11 items-center justify-center border border-hairline text-caption hover:border-text/30 hover:text-text transition-colors">
              <ServiceIcon name={social.name} iconUrl={social.iconUrl} />
            </a>
          </li>
        ))}
      </ul>
    </aside>
  )
}
