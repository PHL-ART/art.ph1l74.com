import { readSpecialProject, specialPublicationError } from '@/entities/post/specialProject'
import type { Post, Prisma } from '@/generated/prisma'
import { extractPhotoKeys } from '@/shared/lib/extractFirstPhoto'
import { InvalidSpecialProject } from '@/features/admin/scheduling/specialPublication'

type Stored = Pick<Post, 'format' | 'body' | 'coverImageKey' | 'title' | 'status'>

export async function specialPostMedia(
  tx: Prisma.TransactionClient,
  stored: Stored,
  data: { body?: unknown; title?: string; coverImageKey?: string | null },
): Promise<Prisma.MediaFileUpdateManyWithoutPostsNestedInput | undefined> {
  if (stored.format !== 'SPECIAL') {
    if (readSpecialProject(data.body)) throw new InvalidSpecialProject('Формат документа не совпадает с форматом публикации')
    return undefined
  }
  const project = readSpecialProject(data.body ?? stored.body)
  if (!project) throw new InvalidSpecialProject('Не удалось прочитать структуру спецпроекта')
  if (stored.status !== 'DRAFT') {
    const error = specialPublicationError(data.title ?? stored.title, project)
    if (error) throw new InvalidSpecialProject(error)
  }
  if (data.body === undefined && data.coverImageKey === undefined) return undefined
  const cover = data.coverImageKey === undefined ? stored.coverImageKey : data.coverImageKey
  const keys = Array.from(new Set([...(cover ? [cover] : []), ...extractPhotoKeys(project)]))
  const files = await tx.mediaFile.findMany({ where: { key: { in: keys }, type: 'IMAGE' }, select: { id: true } })
  if (files.length !== keys.length) throw new InvalidSpecialProject('Выбери изображения из медиатеки')
  return { set: files }
}
