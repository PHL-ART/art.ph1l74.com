'use client'

import { useEffect, useRef } from 'react'
import Script from 'next/script'

const YM_ID = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID
const GA_ID = process.env.NEXT_PUBLIC_GA_ID
export const analyticsVendors = [GA_ID && 'Google Analytics', YM_ID && 'Яндекс Метрика'].filter(Boolean).join(', ')
const metrikaOptions = { ssr: true, webvisor: true, clickmap: true, trackLinks: true, accurateTrackBounce: true }

export function Analytics({ allowed }: { allowed: boolean | undefined }) {
  const started = useRef(false)

  useEffect(() => {
    if (allowed === undefined || !analyticsVendors) return
    const trackerWindow = window as Window & { ym?: (id: number, method: 'init' | 'destruct', options?: typeof metrikaOptions) => void }
    if (GA_ID) Object.assign(trackerWindow, { [`ga-disable-${GA_ID}`]: !allowed })
    if (YM_ID) Object.assign(trackerWindow, { [`disableYaCounter${YM_ID}`]: !allowed })
    if (allowed) {
      if (started.current && YM_ID) trackerWindow.ym?.(Number(YM_ID), 'init', metrikaOptions)
      started.current = true
      return
    }

    if (started.current && YM_ID) trackerWindow.ym?.(Number(YM_ID), 'destruct')
    const names = document.cookie.split(';').map(cookie => cookie.split('=')[0].trim()).filter(name =>
      /^[\w-]+$/.test(name) && (name === '_ga' || name.startsWith('_ga_') || name.startsWith('_ym_')),
    )
    const domainParts = window.location.hostname.split('.')
    for (const name of names) {
      document.cookie = `${name}=; Max-Age=0; Path=/`
      for (let index = 0; index < domainParts.length - 1; index++) {
        document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${domainParts.slice(index).join('.')}`
      }
    }
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('_ym')) window.localStorage.removeItem(key)
      }
    } catch {}
  }, [allowed])

  if (!allowed) return null
  return (
    <>
      {GA_ID && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              window['ga-disable-${GA_ID}'] = false;
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${GA_ID}');
            `}
          </Script>
        </>
      )}

      {YM_ID && (
        <>
          <Script id="yandex-metrika" strategy="afterInteractive">
            {`
              (function(m,e,t,r,i,k,a){
                m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
                m[i].l=1*new Date();
                for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
                k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
              })(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=${YM_ID}','ym');

              window['disableYaCounter${YM_ID}'] = false;
              ym(${YM_ID}, 'init', ${JSON.stringify(metrikaOptions)});
            `}
          </Script>
        </>
      )}
    </>
  )
}
