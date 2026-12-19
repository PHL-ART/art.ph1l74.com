import Image from 'next/image'
import Link from 'next/link'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import type { RelatedPost } from '../relatedPosts'

export function RelatedPosts({ posts, mediaBase }: { posts: RelatedPost[]; mediaBase: string }) {
  if (posts.length === 0) return null

  return (
    <aside className="mt-12 border-t border-hairline pt-8" aria-labelledby="related-posts">
      <h2 id="related-posts" className="mb-4 font-nav text-[11px] uppercase tracking-widest text-caption">
        Должно понравиться
      </h2>
      <ul className={`grid gap-4 ${posts.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {posts.map(post => {
          const cover = post.coverImageKey && getMediaUrl(post.coverImageKey, mediaBase)
          return (
            <li key={post.id}>
              <Link href={`/post/${encodeURIComponent(post.slug)}`}
                className="block h-full border border-hairline hover:underline focus-visible:underline">
                {cover && (
                  <div className="relative aspect-video overflow-hidden">
                    <Image src={cover} alt="" fill sizes="(min-width: 640px) 344px, 100vw"
                      className="object-cover" />
                  </div>
                )}
                <h3 className="p-3 font-display text-base font-bold lowercase leading-tight text-text">{post.title}</h3>
              </Link>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
