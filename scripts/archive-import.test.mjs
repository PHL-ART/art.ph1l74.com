// @vitest-environment node
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { PrismaPg } from '@prisma/adapter-pg'
import { test } from 'vitest'
import { PrismaClient } from '../src/generated/prisma/index.js'
import { historicalDate, runImport, slugForImport } from './archive-import.mjs'

test('preserves milliseconds and the source time offset as an instant', () => {
  assert.equal(historicalDate('2018-05-09T00:07:06+03:00').toISOString(), '2018-05-08T21:07:06.000Z')
  assert.equal(historicalDate('2015-12-01T19:47:35.978Z').toISOString(), '2015-12-01T19:47:35.978Z')
  assert.throws(() => historicalDate('2018-05-09T00:07:06'))
})

test('uses a repeatable slug for a Cyrillic source title', () => {
  assert.equal(slugForImport({ title: 'Гродно', source: 'telegram', sourceId: '1235' }), 'grodno-telegram-1235')
})

const manifest = process.env.ARCHIVE_IMPORT_TEST_MANIFEST
const database = process.env.ARCHIVE_IMPORT_DATABASE_URL

test.skipIf(!manifest || !database)('imports and replays the archive with historical dates and no deliveries', async () => {
  const url = new URL(database)
  assert.equal(url.hostname, '127.0.0.1')
  assert.equal(url.pathname, '/phl_archive_test')
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: database }) })
  const objects = new Map()
  const unexpectedRequests = []
  const server = createServer(async (req, res) => {
    const key = new URL(req.url, 'http://localhost').pathname
    const object = objects.get(key)
    if (req.method === 'HEAD' && object) {
      res.writeHead(200, { 'Content-Length': object.length, 'x-amz-meta-sha256': object.hash }).end()
      return
    }
    if (req.method === 'HEAD') {
      res.writeHead(404).end()
      return
    }
    if (req.method !== 'PUT' || req.headers['if-none-match'] !== '*') {
      unexpectedRequests.push(`${req.method} ${key}: unsupported request`)
      res.writeHead(400).end()
      return
    }
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const data = Buffer.concat(chunks)
    const hash = createHash('sha256').update(data).digest('hex')
    if (hash !== req.headers['x-amz-meta-sha256']) {
      unexpectedRequests.push(`${req.method} ${key}: digest mismatch (${data.length} bytes, ${req.headers['content-encoding'] ?? 'no encoding'})`)
      res.writeHead(400).end()
      return
    }
    if (object) {
      res.writeHead(412).end()
      return
    }
    objects.set(key, { hash, length: data.length })
    res.writeHead(200).end()
  })

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    assert.equal(await prisma.post.count(), 0, 'The pilot requires an empty test database')
    const env = {
      ARCHIVE_IMPORT_DATABASE_URL: database,
      ARCHIVE_IMPORT_S3_ENDPOINT: `http://127.0.0.1:${server.address().port}`,
      ARCHIVE_IMPORT_S3_BUCKET: 'phl-archive-test',
    }
    for (const [slug, name] of [['foto', 'Фото'], ['kino', 'Кино'], ['teksty', 'Тексты']]) {
      await prisma.category.upsert({ where: { slug }, update: {}, create: { slug, name } })
    }
    await prisma.tag.create({ data: { name: 'блог', slug: 'existing-blog' } })
    const expected = JSON.parse(await readFile(manifest, 'utf8')).posts
    assert.ok(expected.length > 0)
    const first = await runImport({ manifest, applyTest: true, env }).catch(error => {
      assert.deepEqual(unexpectedRequests, [])
      throw error
    })
    assert.ok(first.every(row => row.action === 'created'))
    const saved = await prisma.post.findMany({
      include: { socialLinks: { include: { social: true } }, categories: true, tags: true, mediaFiles: true },
    })
    assert.equal(saved.length, expected.length)
    for (const post of expected) {
      const row = saved.find(record => record.slug === slugForImport(post))
      assert.equal(row.status, 'PUBLISHED')
      assert.equal(row.publishedAt.toISOString(), post.publishedAt)
      assert.equal(row.createdAt.toISOString(), post.publishedAt)
      assert.deepEqual(row.categories.map(category => category.name).sort(), [...post.categories].sort())
      assert.deepEqual(row.tags.map(tag => tag.name.toLowerCase()).sort(), post.tags.map(tag => tag.toLowerCase()).sort())
      for (const tag of row.tags.filter(tag => tag.name.toLowerCase() === 'блог')) assert.equal(tag.slug, 'existing-blog')
      assert.deepEqual(row.mediaFiles.map(asset => asset.key).sort(), [...new Set(post.media.map(asset => asset.key))].sort())
      assert.deepEqual(row.body.blocks.filter(block => block.type === 'image'), post.blocks.filter(block => block.type === 'image'))
      assert.deepEqual(row.socialLinks.map(link => [link.social.slug, link.externalId, link.url]).sort(),
        post.links.map(link => [link.slug, link.id, link.url]).sort())
    }

    const counts = () => Promise.all([
      prisma.post.count(), prisma.mediaFile.count(), prisma.socialLink.count(), prisma.tag.count(),
      prisma.publicationSchedule.count(), prisma.publicationDelivery.count(),
    ])
    const initial = await counts()
    assert.equal(initial[1], objects.size)
    assert.deepEqual(initial.slice(-2), [0, 0])
    const repeated = await runImport({ manifest, applyTest: true, env })
    assert.deepEqual(repeated.map(row => row.postId), first.map(row => row.postId))
    assert.ok(repeated.every(row => row.action === 'exists'))
    assert.deepEqual(await counts(), initial)
    assert.equal(objects.size, initial[1])
  } finally {
    server.close()
    await prisma.$disconnect()
  }
}, 60_000)
