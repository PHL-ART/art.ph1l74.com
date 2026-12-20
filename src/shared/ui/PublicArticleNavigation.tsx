'use client'

import type { MouseEvent, ReactNode } from 'react'
import { useRouter } from 'next/navigation'

export function PublicArticleNavigation({ children, categorySlugs }: {
  children: ReactNode
  categorySlugs: string[]
}) {
  const router = useRouter()

  function followArticleLink(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || !(event.target instanceof Element)) return

    // Editorial HTML is sanitized server-side and renders its links as native anchors.
    const link = event.target.closest<HTMLAnchorElement>('.article-copy a[href], .special-copy a[href]')
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return
    if (link.origin !== window.location.origin) return
    if (link.hash && link.pathname === window.location.pathname && link.search === window.location.search) return

    const route = link.pathname.replace(/\/$/, '') || '/'
    if (!['/', '/posts', '/search', '/tops'].includes(route) &&
      !/^\/post\/[^/]+$/.test(route) && !categorySlugs.some(slug => route === `/${encodeURIComponent(slug)}`)) return

    event.preventDefault()
    router.push(link.pathname + link.search + link.hash)
  }

  return <main className="min-h-screen mx-auto max-w-[1440px]" onClick={followArticleLink}>{children}</main>
}
