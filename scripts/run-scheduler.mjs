import { setTimeout as delay } from 'node:timers/promises'

const secret = process.env.SCHEDULER_SECRET
if (!secret) throw new Error('SCHEDULER_SECRET is required')

const endpoint = process.env.SCHEDULER_ENDPOINT || 'http://127.0.0.1:3000/api/internal/publish-scheduled'
const stop = new AbortController()
const shutdown = () => stop.abort()
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)

while (!stop.signal.aborted) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}` },
      redirect: 'error',
      signal: AbortSignal.any([stop.signal, AbortSignal.timeout(45_000)]),
    })
    if (!response.ok) console.error(`[scheduler] Tick returned HTTP ${response.status}`)
    await response.body?.cancel()
  } catch {
    if (!stop.signal.aborted) console.error('[scheduler] Could not reach the publication endpoint')
  }

  try {
    await delay(30_000, undefined, { signal: stop.signal })
  } catch (error) {
    if (!stop.signal.aborted) throw error
  }
}
