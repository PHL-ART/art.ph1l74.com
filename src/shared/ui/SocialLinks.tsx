import Image from 'next/image'
import type { SocialLinkPurpose } from '@/generated/prisma'
import { normalizePublicLink } from '@/shared/lib/publicLink'

interface SocialLinkItem {
  id: string
  url: string
  purpose?: SocialLinkPurpose | null
  social: { id: string; name: string; iconUrl: string | null }
}

function linkLabel(name: string, purpose: SocialLinkItem['purpose']) {
  if (purpose === 'ORIGINAL') return `Оригинал ${name === 'Medium' ? 'на' : 'в'} ${name}`
  if (purpose === 'ANNOUNCEMENT') return `Анонс ${name === 'Medium' ? 'на' : 'в'} ${name}`
  return name
}

export function SocialLinks({ links }: { links: SocialLinkItem[] }) {
  const publicLinks = links.flatMap(link => {
    const url = normalizePublicLink(link.url)
    return url ? [{ ...link, url }] : []
  })
  if (publicLinks.length === 0) return null
  return (
    <aside className="mt-12 pt-8 border-t border-hairline">
      <p className="font-nav uppercase tracking-widest text-[11px] text-caption mb-4">Доступно также в</p>
      <ul className="flex flex-wrap gap-3">
        {publicLinks.map(({ id, url, social, purpose }) => (
          <li key={id}>
            <a href={url} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-[4px] border border-hairline text-caption hover:text-text hover:border-text/30 transition-colors min-h-[44px]">
              {social.iconUrl && <Image src={social.iconUrl} alt="" width={16} height={16} unoptimized />}
              <span className="font-nav font-semibold uppercase tracking-widest text-[11px]">{linkLabel(social.name, purpose)}</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  )
}
