import Link from 'next/link'
import { Badge } from '@mantine/core'
import type { ReactNode } from 'react'
import { getPostPlatforms } from '@/features/admin/lib/getPostPlatforms'
import type { AdminPost, EditTaxonomy } from '@/features/admin/types'
import { SourceLinksEditor, type SourcePlatform } from '@/features/editor/ui/SourceLinksEditor'
import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import { DeletePostButton, studioActionClass } from './DeletePostButton'
import { PostTagsEditor } from './PostTagsEditor'

const statusNames = { PUBLISHED: 'Опубликовано', SCHEDULED: 'Запланировано', DRAFT: 'Черновик' }

export interface PostPanelContext {
  tagOptions: EditTaxonomy['tags']
  sourcePlatforms: SourcePlatform[]
  onTagsSaved: (id: string, tags: NonNullable<AdminPost['tags']>) => void
  onLinksSaved: () => void
}

export function PostSettingsPanel({ post, onDeleted, onClose, tagOptions, sourcePlatforms, onTagsSaved, onLinksSaved, children }: PostPanelContext & {
  post: AdminPost | null
  onDeleted: (id: string) => void
  onClose?: () => void
  children?: ReactNode
}) {
  const mediaBase = useMediaBaseUrl()
  const cover = post?.coverImageKey ? getMediaUrl(post.coverImageKey, mediaBase) : null
  const platforms = post ? getPostPlatforms(post) : []

  return (
    <aside data-calendar-panel aria-label="Материал" className="border border-white/10 bg-[#181415]">
      <header data-material-header className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <h2 className="font-nav text-[11px] font-bold uppercase tracking-wider text-white/65">Материал</h2>
        {onClose && <button type="button" onClick={onClose} className="min-h-9 px-2 text-sm text-white/75 hover:text-white">Закрыть</button>}
      </header>
      {post ? (
        <div data-material-body className="grid gap-4 p-4">
          {cover && <div aria-hidden="true" className="hidden h-28 bg-cover bg-center lg:block" style={{ backgroundImage: `url("${cover}")` }} />}
          <div className="min-w-0 break-words">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {post.categories.map(category => <Badge key={category.slug} variant="outline">{category.name}</Badge>)}
              <Badge color="dark.3" variant="outline">{statusNames[post.status]}</Badge>
            </div>
            <h3 className="font-display text-lg leading-tight">{post.title || 'Без названия'}</h3>
          </div>
          <div>
            <p className="mb-1 font-nav text-[11px] font-semibold uppercase tracking-wide text-white/70">На других площадках</p>
            {platforms.length ? (
              <ul className="flex flex-wrap gap-2">
                {platforms.map(({ id, url, social }) => (
                  <li key={id}><Badge component="a" href={url} target="_blank" rel="noopener noreferrer"
                    size="lg" variant="outline" className="hover:bg-white/10">
                    {social.name}<span aria-hidden="true"> ↗</span>
                  </Badge></li>
                ))}
              </ul>
            ) : <p className="text-sm text-white/65">Ссылок пока нет</p>}
          </div>
          <PostTagsEditor key={post.id} post={post} options={tagOptions} onSaved={tags => onTagsSaved(post.id, tags)} />
          {children}
          <div className="grid gap-2">
            <Link href={`/admin/post/${post.id}`} className={studioActionClass}>Редактировать</Link>
            <SourceLinksEditor key={post.id} postId={post.id} platforms={sourcePlatforms}
              links={post.socialLinks ?? []} onChange={onLinksSaved} />
            <DeletePostButton key={post.id} postId={post.id} title={post.title} onDeleted={onDeleted} />
          </div>
        </div>
      ) : <p className="p-4 text-sm text-white/65">Выберите материал</p>}
    </aside>
  )
}
