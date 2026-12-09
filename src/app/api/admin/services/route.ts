import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { parseService, serializeService, serviceError, serviceSelect } from '@/features/services/server/catalog'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  if (!await getServerSession(authOptions)) return Response.json({ error: 'Требуется вход в студию.' }, { status: 401 })

  const configuredOnly = new URL(req.url).searchParams.get('configured') === 'true'
  const rows = await prisma.social.findMany({ select: serviceSelect, orderBy: { name: 'asc' } })
  const services = rows.map(serializeService)
  return Response.json({ services: configuredOnly ? services.filter(service => service.configured) : services })
}

export async function POST(req: Request) {
  if (!await getServerSession(authOptions)) return Response.json({ error: 'Требуется вход в студию.' }, { status: 401 })
  try {
    const parsed = parseService(await req.json())
    if (!parsed.data) return Response.json({ error: parsed.error }, { status: 400 })
    const service = await prisma.social.create({ data: parsed.data, select: serviceSelect })
    return Response.json({ service: serializeService(service) }, { status: 201 })
  } catch (error) {
    return serviceError(error)
  }
}
