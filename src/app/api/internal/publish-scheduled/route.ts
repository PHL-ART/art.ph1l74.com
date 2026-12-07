import { timingSafeEqual } from 'node:crypto'
import { runScheduledPublications } from '@/features/admin/scheduling/runScheduledPublications'

export async function POST(request: Request) {
  const secret = process.env.SCHEDULER_SECRET
  const header = request.headers.get('authorization')
  if (!secret || !header) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const input = Buffer.from(header)
  const expected = Buffer.from(`Bearer ${secret}`)
  if (input.length !== expected.length || !timingSafeEqual(input, expected)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const result = await runScheduledPublications()
  return Response.json(result, { status: result.errors ? 500 : 200 })
}
