import { readPostBlocks, readSpecialProject, specialPublicationError } from '@/entities/post/specialProject'
import { isPhotoCollection } from '@/entities/post/photoCollection'
import { isAudioBlock } from '@/entities/post/audioBlock'
import type { Post, Prisma } from '@/generated/prisma'
import { extractPhotoKeys } from '@/shared/lib/extractFirstPhoto'
import { InvalidSpecialProject } from '@/features/admin/scheduling/specialPublication'

type Stored = Pick<Post, 'format' | 'body' | 'coverImageKey' | 'title' | 'status'>

function collectionKeys(body: unknown) {
  return Array.from(new Set(readPostBlocks(body).filter(isPhotoCollection).flatMap(block => block.photos.map(photo => photo.key))))
}

export async function postMediaUpdate(
  tx: Prisma.TransactionClient,
  stored: Stored,
  data: { body?: unknown; title?: string; coverImageKey?: string | null },
): Promise<Prisma.MediaFileUpdateManyWithoutPostsNestedInput | undefined> {
  if (stored.format !== 'SPECIAL') {
    if (readSpecialProject(data.body)) throw new InvalidSpecialProject('Формат документа не совпадает с форматом публикации')
    if (data.body === undefined) return undefined
    const audio = readPostBlocks(data.body).filter(isAudioBlock)
    const previousAudio = readPostBlocks(stored.body).filter(isAudioBlock)
    const images = collectionKeys(data.body)
    const tracks = Array.from(new Set(audio.flatMap(block => block.key || [])))
    const previous = new Set([
      ...collectionKeys(stored.body),
      ...previousAudio.flatMap(block => [block.key, block.coverKey]).filter((key): key is string => Boolean(key)),
    ])
    if (!images.length && !tracks.length && !previous.size) return undefined

    const referenced = new Set([...extractPhotoKeys(data.body), ...images, ...tracks])
    const cover = data.coverImageKey === undefined ? stored.coverImageKey : data.coverImageKey
    const removed = Array.from(previous).flatMap(key => key !== cover && !referenced.has(key) ? [{ key }] : [])
    const [imageFiles, audioFiles] = await Promise.all([
      images.length ? tx.mediaFile.findMany({ where: { key: { in: images }, type: 'IMAGE' }, select: { id: true } }) : [],
      tracks.length ? tx.mediaFile.findMany({ where: { key: { in: tracks }, type: 'AUDIO' }, select: { id: true } }) : [],
    ])
    if (imageFiles.length !== images.length) throw new InvalidSpecialProject('Выбери изображения из медиатеки')
    if (audioFiles.length !== tracks.length) throw new InvalidSpecialProject('Выбери аудио из медиатеки')
    return { connect: [...imageFiles, ...audioFiles], disconnect: removed }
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
