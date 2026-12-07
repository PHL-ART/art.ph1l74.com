import { revalidatePath } from 'next/cache'

export function revalidatePublication(post: { slug: string; categories: { slug: string }[] }) {
  revalidatePath('/')
  revalidatePath('/posts')
  revalidatePath(`/post/${post.slug}`)
  for (const { slug } of post.categories) revalidatePath(`/${slug}`)
}
