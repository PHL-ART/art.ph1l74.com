import { createHash } from 'node:crypto'
import { open, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { PrismaPg } from '@prisma/adapter-pg'
import DOMPurify from 'isomorphic-dompurify'
import { PrismaClient } from '../src/generated/prisma/index.js'
import { slugify } from '../src/features/editor/lib/slugify.ts'

const categorySlugs = new Map([['Фото', 'foto'], ['Кино', 'kino'], ['Тексты', 'teksty']])
const allowedTags = ['p', 'br', 'strong', 'b', 'em', 'i', 's', 'strike', 'del', 'u', 'a', 'blockquote', 'ul', 'ol', 'li', 'pre', 'code']
const tagKey = name => name.trim().replace(/\s+/gu, ' ').toLowerCase()

export function historicalDate(value) {
  if (typeof value !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/u.test(value)) {
    throw new Error('Дата архива должна содержать часовой пояс')
  }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) throw new Error('Некорректная дата архива')
  return date
}

export function slugForImport(post) {
  if (!['medium', 'telegram'].includes(post.source) || !/^[a-z0-9]+$/iu.test(post.sourceId)) {
    throw new Error('Некорректный ключ источника')
  }
  return `${slugify(post.title).slice(0, 70).replace(/-$/u, '') || 'post'}-${post.source}-${post.sourceId}`.toLowerCase()
}

function publicUrl(value) {
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Некорректная ссылка на оригинал')
  }
  return url.href
}

async function loadAsset(folder, asset) {
  if (!/^[a-f0-9]{64}\.(?:jpg|png|gif|webp)$/u.test(asset.file) || asset.key !== `media/archive/${asset.file}`) {
    throw new Error('Некорректный ключ файла архива')
  }
  const data = await readFile(resolve(folder, 'assets', asset.file))
  const digest = createHash('sha256').update(data).digest('hex')
  if (digest !== asset.sha256 || !asset.file.startsWith(digest + '.') || data.length !== asset.size) {
    throw new Error(`Размер или контрольная сумма не совпадает: ${asset.file}`)
  }
  return data
}

async function verifyPosts(posts, folder) {
  const keys = new Set()
  for (const post of posts) {
    const slug = slugForImport(post)
    if (keys.has(slug)) throw new Error(`Повтор в манифесте: ${slug}`)
    keys.add(slug)
    historicalDate(post.publishedAt)
    if (!post.title.trim() || !post.categories.length || post.categories.some(name => !categorySlugs.has(name))) {
      throw new Error(`Не заполнено название или раздел: ${slug}`)
    }
    if (!post.links.some(link => link.slug === post.source && link.id === post.sourceId)) {
      throw new Error(`Отсутствует ссылка на источник: ${slug}`)
    }
    for (const link of post.links) publicUrl(link.url)
    for (const asset of post.media) await loadAsset(folder, asset)
  }
}

function cleanBlocks(blocks) {
  return blocks.flatMap(block => {
    if (block.type !== 'text') return [block]
    const html = DOMPurify.sanitize(block.html, { ALLOWED_TAGS: allowedTags, ALLOWED_ATTR: ['href'] })
    return html.trim() ? [{ type: 'text', html }] : []
  })
}

async function matchLinks(client, links) {
  const rows = await client.socialLink.findMany({
    where: { OR: links.map(link => ({
      social: { slug: link.slug },
      OR: [{ externalId: link.id }, { url: publicUrl(link.url) }],
    })) },
    select: { postId: true },
  })
  const ids = [...new Set(rows.map(row => row.postId))]
  if (ids.length > 1) throw new Error('Ссылки источника связаны с разными постами')
  return ids[0]
}

async function resolveTags(tx, names) {
  const records = await tx.tag.findMany({ select: { id: true, name: true, slug: true } })
  const ids = []
  for (const name of new Map(names.map(value => [tagKey(value), value])).values()) {
    const matches = records.filter(record => tagKey(record.name) === tagKey(name))
    if (matches.length > 1) throw new Error(`Несколько тегов с именем «${name}»`)
    if (matches.length === 1) {
      ids.push({ id: matches[0].id })
      continue
    }
    const slug = slugify(name)
    if (!slug || records.some(record => record.slug === slug)) throw new Error(`Конфликт slug тега «${name}»`)
    const tag = await tx.tag.create({ data: { name, slug }, select: { id: true } })
    ids.push(tag)
  }
  return ids
}

async function upload(s3, bucket, asset, data) {
  const object = { Bucket: bucket, Key: asset.key }
  const verifyExisting = async () => {
    const existing = await s3.send(new HeadObjectCommand(object))
    if (existing.ContentLength !== asset.size || existing.Metadata?.sha256 !== asset.sha256) {
      throw new Error(`Конфликт объекта S3: ${asset.key}`)
    }
  }
  try {
    await verifyExisting()
    return
  } catch (error) {
    if (error.$metadata?.httpStatusCode !== 404) throw error
  }
  try {
    await s3.send(new PutObjectCommand({
      ...object, Body: data, ContentType: asset.contentType,
      IfNoneMatch: '*', Metadata: { sha256: asset.sha256 },
    }))
  } catch (error) {
    if (error.$metadata?.httpStatusCode !== 412) throw error
    await verifyExisting()
  }
}

async function importPost(prisma, s3, bucket, post, folder) {
  const slug = slugForImport(post)
  const existing = await matchLinks(prisma, post.links)
  if (existing) return { slug, postId: existing, action: 'exists' }
  for (const asset of post.media) await upload(s3, bucket, asset, await loadAsset(folder, asset))

  return prisma.$transaction(async tx => {
    // Serialize the source-link check and inserts across concurrent import runs.
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(621210451)`
    const matched = await matchLinks(tx, post.links)
    if (matched) return { slug, postId: matched, action: 'exists' }
    if (await tx.post.findUnique({ where: { slug }, select: { id: true } })) throw new Error(`Slug уже занят: ${slug}`)

    const tags = await resolveTags(tx, post.tags)
    const media = []
    for (const asset of new Map(post.media.map(item => [item.key, item])).values()) {
      const { key, filename, size } = asset
      media.push(await tx.mediaFile.upsert({
        where: { key }, update: {}, create: { key, filename, size, type: 'IMAGE' }, select: { id: true },
      }))
    }
    const links = []
    for (const link of post.links) {
      const social = await tx.social.upsert({
        where: { slug: link.slug }, update: {}, create: { slug: link.slug, name: link.name }, select: { id: true },
      })
      links.push({ socialId: social.id, externalId: link.id, url: publicUrl(link.url) })
    }
    const publishedAt = historicalDate(post.publishedAt)
    const saved = await tx.post.create({
      data: {
        slug, title: post.title, body: { blocks: cleanBlocks(post.blocks) },
        status: 'PUBLISHED', createdAt: publishedAt, publishedAt, coverImageKey: post.media[0]?.key,
        categories: { connect: post.categories.map(name => ({ slug: categorySlugs.get(name) })) },
        tags: { connect: tags }, mediaFiles: { connect: media }, socialLinks: { create: links },
      },
      select: { id: true, publishedAt: true },
    })
    return { slug, postId: saved.id, publishedAt: saved.publishedAt, action: 'created' }
  })
}

async function checkBackup(backup) {
  if (!backup) throw new Error('Укажите --backup с проверенным дампом PostgreSQL')
  const file = await open(backup, 'r')
  try {
    const signature = Buffer.alloc(5)
    await file.read(signature, 0, signature.length, 0)
    if (signature.toString() !== 'PGDMP') throw new Error('Ожидается резервная копия pg_dump в custom format')
  } finally {
    await file.close()
  }
}

export async function runImport({ manifest, applyTest = false, applyProduction = false, backup, env = process.env, onResult }) {
  if (applyTest && applyProduction) throw new Error('Выберите один режим импорта')
  const folder = dirname(resolve(manifest))
  const { posts } = JSON.parse(await readFile(manifest, 'utf8'))
  await verifyPosts(posts, folder)
  if (!applyTest && !applyProduction) {
    return posts.map(post => ({ slug: slugForImport(post), action: 'planned', publishedAt: historicalDate(post.publishedAt) }))
  }

  const database = new URL(applyProduction ? env.DATABASE_URL : env.ARCHIVE_IMPORT_DATABASE_URL)
  const endpoint = new URL(applyProduction ? `https://${env.S3_ENDPOINT}` : env.ARCHIVE_IMPORT_S3_ENDPOINT)
  const bucket = applyProduction ? env.S3_BUCKET : env.ARCHIVE_IMPORT_S3_BUCKET
  if (applyProduction) {
    if (database.pathname !== '/ph1l74-art' || !env.S3_ENDPOINT || !bucket || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
      throw new Error('Проверьте настройки базы ph1l74-art и хранилища для основного импорта')
    }
    await checkBackup(backup)
  } else if (database.hostname !== '127.0.0.1' || database.pathname !== '/phl_archive_test' ||
      endpoint.hostname !== '127.0.0.1' || !['http:', 'https:'].includes(endpoint.protocol) || bucket !== 'phl-archive-test') {
    throw new Error('Пробный импорт разрешён только в локальные phl_archive_test и phl-archive-test')
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: database.href }) })
  const s3 = new S3Client({
    endpoint: endpoint.href, forcePathStyle: true,
    region: applyProduction ? env.S3_REGION ?? 'default' : env.ARCHIVE_IMPORT_S3_REGION ?? 'us-east-1',
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: applyProduction ? env.S3_ACCESS_KEY_ID : env.ARCHIVE_IMPORT_S3_ACCESS_KEY_ID ?? 'archive-test',
      secretAccessKey: applyProduction ? env.S3_SECRET_ACCESS_KEY : env.ARCHIVE_IMPORT_S3_SECRET_ACCESS_KEY ?? 'archive-test',
    },
  })
  try {
    const results = []
    for (const post of posts) {
      try {
        const result = await importPost(prisma, s3, bucket, post, folder)
        results.push(result)
        await onResult?.(result)
      } catch (error) {
        throw new Error(`${post.source}:${post.sourceId}: ${error.message}`, { cause: error })
      }
    }
    return results
  } finally {
    s3.destroy()
    await prisma.$disconnect()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { values } = parseArgs({ options: {
      manifest: { type: 'string' }, 'apply-test': { type: 'boolean' },
      'apply-production': { type: 'boolean' }, backup: { type: 'string' },
    } })
    if (!values.manifest) throw new Error('Укажите --manifest <manifest.json>')
    const applyProduction = values['apply-production']
    const results = await runImport({
      manifest: values.manifest, applyTest: values['apply-test'], applyProduction, backup: values.backup,
      onResult: applyProduction ? result => console.log(JSON.stringify(result)) : undefined,
    })
    if (!applyProduction) console.log(JSON.stringify(results, null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
