'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { randomUUID } from 'node:crypto'
import { newSpecialProject } from '@/entities/post/specialProject'

export async function createDraft(format: 'ARTICLE' | 'SPECIAL' = 'ARTICLE'): Promise<string> {
  const session = await getServerSession(authOptions)
  if (!session) throw new Error('Unauthorized')
  if (format !== 'ARTICLE' && format !== 'SPECIAL') throw new Error('Unknown post format')

  const post = await prisma.post.create({
    data: {
      title: '',
      slug: `draft-${randomUUID()}`,
      format,
      body: format === 'SPECIAL' ? newSpecialProject() : { blocks: [] },
      status: 'DRAFT',
    },
    select: { id: true },
  })

  return post.id
}
