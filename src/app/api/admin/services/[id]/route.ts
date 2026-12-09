import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { isPublicationDestination, parseService, serializeService, serviceError, serviceSelect } from '@/features/services/server/catalog'

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  if (!await getServerSession(authOptions)) return Response.json({ error: 'Требуется вход в студию.' }, { status: 401 })
  try {
    const existing = await prisma.social.findUniqueOrThrow({ where: { id: params.id }, select: serviceSelect })
    const parsed = parseService(await req.json(), existing)
    if (!parsed.data) return Response.json({ error: parsed.error }, { status: 400 })
    if (existing.slug !== parsed.data.slug && await isPublicationDestination(existing.slug)) {
      return Response.json({ error: 'Этот slug используется в расписании или истории отправок.' }, { status: 409 })
    }
    const service = await prisma.social.update({ where: { id: existing.id }, data: parsed.data, select: serviceSelect })
    revalidatePath('/post/[postSlug]', 'page')
    return Response.json({ service: serializeService(service) })
  } catch (error) {
    return serviceError(error)
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  if (!await getServerSession(authOptions)) return Response.json({ error: 'Требуется вход в студию.' }, { status: 401 })
  try {
    const service = await prisma.social.findUniqueOrThrow({ where: { id: params.id }, select: { slug: true } })
    if (await isPublicationDestination(service.slug)) {
      return Response.json({ error: 'Площадка используется в расписании или истории отправок.' }, { status: 409 })
    }
    await prisma.social.delete({ where: { id: params.id } })
    return new Response(null, { status: 204 })
  } catch (error) {
    return serviceError(error)
  }
}
