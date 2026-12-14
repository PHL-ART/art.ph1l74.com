import { specialPublicationError } from '@/entities/post/specialProject'
import type { Prisma } from '@/generated/prisma'

export class InvalidSpecialProject extends Error {}

export async function assertPublishableSpecial(tx: Prisma.TransactionClient, postId: string) {
  const post = await tx.post.findUnique({
    where: { id: postId, format: 'SPECIAL' },
    select: { title: true, body: true },
  })
  if (!post) return
  const error = specialPublicationError(post.title, post.body)
  if (error) throw new InvalidSpecialProject(error)
}
