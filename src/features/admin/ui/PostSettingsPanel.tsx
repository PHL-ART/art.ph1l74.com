import Link from 'next/link'
import { getPostPlatforms } from '@/features/admin/lib/getPostPlatforms'
import type { AdminPost } from '@/features/admin/types'
import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { DeletePostButton, studioActionClass } from './DeletePostButton'

export function PostSettingsPanel({ post, onDeleted, onClose }: {
  post: AdminPost | null
  onDeleted: (id: string) => void
  onClose?: () => void
}) {
  const mediaBase = useMediaBaseUrl()
  const cover = post?.coverImageKey ? getMediaUrl(post.coverImageKey, mediaBase) : null
  const platforms = post ? getPostPlatforms(post) : []

  return (
    <aside data-calendar-panel aria-label="Материал" className="border border-white/10 bg-[#181415]">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <h2 className="font-nav text-[11px] font-bold uppercase tracking-wider text-white/65">Материал</h2>
        {onClose && <button type="button" onClick={onClose} className="min-h-9 px-2 text-sm text-white/75 hover:text-white">Закрыть</button>}
      </header>
      {post ? (
        <div className="grid gap-4 p-4">
          {cover && <div aria-hidden="true" className="hidden h-28 bg-cover bg-center lg:block" style={{ backgroundImage: `url("${cover}")` }} />}
          <div className="min-w-0 break-words">
            <p className="mb-1 font-nav text-[11px] font-bold uppercase text-[#ff7568]">
              {[...post.categories.map(category => category.name), 'Опубликовано'].join(' · ')}
            </p>
            <h3 className="font-display text-lg leading-tight">{post.title || 'Без названия'}</h3>
          </div>
          <div>
            <p className="mb-1 font-nav text-[11px] font-semibold uppercase tracking-wide text-white/70">На других площадках</p>
            {platforms.length ? (
              <ul className="flex flex-wrap gap-x-4">
                {platforms.map(({ id, url, social }) => (
                  <li key={id}><a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 text-sm underline underline-offset-4 hover:text-[#ff7568]">
                    {social.name}<span aria-hidden="true">↗</span>
                  </a></li>
                ))}
              </ul>
            ) : <p className="text-sm text-white/65">Ссылок пока нет</p>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/admin/post/${post.id}`} className={`${studioActionClass} !bg-[var(--studio-action)] hover:!bg-[#a02622]`}>Редактировать</Link>
            <DeletePostButton key={post.id} postId={post.id} title={post.title} onDeleted={onDeleted} />
          </div>
        </div>
      ) : <p className="p-4 text-sm text-white/65">Выберите материал в архиве</p>}
    </aside>
  )
}
