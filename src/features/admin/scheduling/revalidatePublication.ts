import { revalidatePath } from 'next/cache'

type Publication = { slug: string; categories: { slug: string }[] }

export function revalidatePublication(post: Publication) {
  revalidatePublications([post])
}

export function revalidatePublications(posts: Publication[]) {
  const paths = new Set(['/', '/posts'])
  for (const post of posts) {
    paths.add(`/post/${post.slug}`)
    for (const { slug } of post.categories) paths.add(`/${slug}`)
  }
  paths.forEach(path => revalidatePath(path))
}
