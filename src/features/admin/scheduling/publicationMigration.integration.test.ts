// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { Client } from 'pg'
import { expect, it } from 'vitest'

const databaseUrl = process.env.PHL_SCHEDULER_TEST_DATABASE_URL
const migration = '20261209120000_crossposting_destinations'

it.skipIf(!databaseUrl)('backfills legacy schedules and preserves historical links without queuing processed deliveries', async () => {
  const url = new URL(databaseUrl!)
  if (url.hostname !== '127.0.0.1' || url.pathname !== '/phl_schedule_test') {
    throw new Error('Tests require an isolated phl_schedule_test database on 127.0.0.1')
  }

  const client = new Client({ connectionString: url.href })
  const schema = `migration_${randomUUID().replace(/-/g, '')}`
  const migrations = 'prisma/migrations'
  const readMigration = (directory: string) => readFile(`${migrations}/${directory}/migration.sql`, 'utf8')
  await client.connect()
  try {
    await client.query(`CREATE SCHEMA "${schema}"; SET search_path TO "${schema}";`)
    const directories = await readdir(migrations, { withFileTypes: true })
    for (const directory of directories.filter(entry => entry.isDirectory() && entry.name < migration)
      .sort((a, b) => a.name.localeCompare(b.name))) {
      await client.query(await readMigration(directory.name))
    }

    await client.query(`
      INSERT INTO "Post" ("id", "slug", "title", "body", "updatedAt", "scheduledAt", "status")
      SELECT id, id, id, '{}', '2026-12-07 12:00', '2026-12-08 12:34',
        CASE WHEN id IN ('site', 'pending') THEN 'SCHEDULED'::"PostStatus" ELSE 'PUBLISHED'::"PostStatus" END
      FROM unnest(ARRAY['site', 'pending', 'sent', 'sending', 'uncertain', 'failed', 'ready']) AS id;

      INSERT INTO "PublicationSchedule" ("postId", "runAt", "telegram", "state", "error", "updatedAt")
      SELECT "id", "scheduledAt", "id" <> 'site',
        CASE WHEN "id" IN ('site', 'pending') THEN 'PENDING'::"PublicationScheduleState"
             ELSE upper("id")::"PublicationScheduleState" END,
        CASE WHEN "id" = 'failed' THEN 'Forbidden' END, '2026-12-07 12:00'
      FROM "Post";

      INSERT INTO "Social" ("id", "slug", "name") VALUES ('tg', 'telegram', 'Telegram'), ('md', 'medium', 'Medium');
      INSERT INTO "SocialLink" ("id", "postId", "socialId", "url", "externalId", "purpose") VALUES
        ('receipt', 'sending', 'tg', '', '42', NULL),
        ('telegram-original', 'sent', 'tg', 'https://t.me/test/43', '43', 'ANNOUNCEMENT'),
        ('medium-original', 'sent', 'md', 'https://medium.com/p/abc', 'abc', 'ORIGINAL');
    `)

    await client.query(await readMigration(migration))
    const { rows: schedules } = await client.query(`
      SELECT "postId", "channels", to_char("runAt", 'YYYY-MM-DD HH24:MI') AS date
      FROM "PublicationSchedule" ORDER BY "postId"
    `)
    expect(schedules).toHaveLength(7)
    for (const row of schedules) {
      expect(row.date).toBe('2026-12-08 12:34')
      expect(row.channels).toEqual(row.postId === 'site' ? [] : ['telegram'])
    }
    const { rows: deliveries } = await client.query(`SELECT "postId", "slug", "state", "error" FROM "PublicationDelivery" ORDER BY "postId"`)
    expect(deliveries.map(row => [row.postId, row.slug, row.state, row.error])).toEqual([
      ['failed', 'telegram', 'FAILED', 'Forbidden'],
      ['ready', 'telegram', 'UNCERTAIN', null],
      ['sending', 'telegram', 'SENT', null],
      ['sent', 'telegram', 'SENT', null],
      ['uncertain', 'telegram', 'UNCERTAIN', null],
    ])
    const { rows: links } = await client.query(`SELECT "url", "externalId", "purpose" FROM "SocialLink" ORDER BY "id"`)
    expect(links).toEqual([
      { url: 'https://medium.com/p/abc', externalId: 'abc', purpose: 'ORIGINAL' },
      { url: '', externalId: '42', purpose: null },
      { url: 'https://t.me/test/43', externalId: '43', purpose: 'ANNOUNCEMENT' },
    ])
  } finally {
    try {
      await client.query('ROLLBACK')
      await client.query(`DROP SCHEMA "${schema}" CASCADE`)
    } finally {
      await client.end()
    }
  }
}, 15_000)
