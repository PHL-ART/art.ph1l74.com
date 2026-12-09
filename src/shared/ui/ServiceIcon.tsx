import Image from 'next/image'
import { normalizePublicLink } from '@/shared/lib/publicLink'

export function ServiceIcon({ name, iconUrl }: { name: string; iconUrl?: string | null }) {
  const src = normalizePublicLink(iconUrl ?? '')
  return (
    <span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center font-nav text-[10px] font-bold uppercase">
      {src ? <Image src={src} alt="" width={24} height={24} className="size-6 object-contain" unoptimized /> : name.slice(0, 2)}
    </span>
  )
}
