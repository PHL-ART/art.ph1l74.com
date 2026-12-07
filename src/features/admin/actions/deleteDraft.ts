'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { revalidatePath } from 'next/cache'

export async function deleteDraft(postId: string): Promise<{ success: boolean; error?: string }> {
  const session = await getServerSession(authOptions)
  if (!session) return { success: false, error: 'Unauthorized' }

  try {
    const deleted = await prisma.post.deleteMany({ where: { id: postId, status: { not: 'PUBLISHED' } } })
    if (!deleted.count) {
      return { success: false, error: 'Cannot delete published post' }
    }
    revalidatePath('/admin/dashboard')
    return { success: true }
  } catch (err) {
    console.error('[deleteDraft]', err)
    return { success: false, error: 'Failed to delete' }
  }
}
