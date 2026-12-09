import { prisma } from '@/shared/lib/prisma'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { canCrossPost, platformFields } from '../platformFields'

export const serviceSelect = {
  id: true, name: true, slug: true, iconUrl: true, crossPostingEnabled: true, apiToken: true, config: true,
} as const

export function serializeService(service: {
  id: string; name: string; slug: string; iconUrl: string | null; crossPostingEnabled: boolean;
  apiToken: string | null; config: unknown;
}) {
  const { apiToken, config, ...fields } = service
  const values = config as Record<string, unknown> | null
  return {
    ...fields,
    hasToken: Boolean(apiToken?.trim()),
    configured: canCrossPost(service),
    config: Object.fromEntries((platformFields(service.slug) ?? []).flatMap(({ key }) =>
      typeof values?.[key] === 'string' ? [[key, values[key]]] : [])),
  }
}

export function parseService(body: unknown, existing?: { slug: string; apiToken: string | null; config: unknown }) {
  const input = (body ?? {}) as Record<string, unknown>
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const slug = typeof input.slug === 'string' ? input.slug.trim().toLowerCase() : ''
  const icon = typeof input.iconUrl === 'string' ? input.iconUrl.trim() : ''
  const iconUrl = icon ? normalizePublicLink(icon) : null
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { error: 'Укажите название и slug из латинских букв, цифр и дефисов.' }
  }
  if (icon && !iconUrl) return { error: 'Укажите полный HTTP(S)-адрес изображения.' }

  const crossPostingEnabled = input.crossPostingEnabled === true
  const previous = existing?.slug === slug ? existing : undefined
  const apiToken = (typeof input.apiToken === 'string' && input.apiToken.trim()) || previous?.apiToken || null
  const fields = platformFields(slug)
  const values = input.config as Record<string, unknown> | undefined
  const config = Object.fromEntries((fields ?? []).map(({ key }) => [
    key, typeof values?.[key] === 'string' ? values[key].trim() : '',
  ]))
  if (crossPostingEnabled && !fields) return { error: 'Для этой площадки нет провайдера кросс-постинга.' }
  if (crossPostingEnabled && !canCrossPost({ slug, crossPostingEnabled, config, apiToken })) {
    return { error: 'Заполните токен и обязательные поля кросс-постинга.' }
  }

  return { data: {
    name, slug, iconUrl, crossPostingEnabled, apiToken,
    config: crossPostingEnabled || !previous ? config : undefined,
  } }
}

export async function isPublicationDestination(slug: string) {
  const [delivery, schedule] = await Promise.all([
    prisma.publicationDelivery.findFirst({ where: { slug }, select: { slug: true } }),
    prisma.publicationSchedule.findFirst({ where: { channels: { has: slug } }, select: { postId: true } }),
  ])
  return Boolean(delivery || schedule)
}

export function serviceError(error: unknown) {
  const code = (error as { code?: string } | null)?.code
  if (code === 'P2002') return Response.json({ error: 'Сервис с таким slug уже существует.' }, { status: 409 })
  if (code === 'P2003') return Response.json({ error: 'У сервиса есть ссылки на публикации.' }, { status: 409 })
  if (code === 'P2025') return Response.json({ error: 'Сервис не найден.' }, { status: 404 })
  console.error('[services]', code ?? 'unexpected error')
  return Response.json({ error: 'Не удалось сохранить изменение.' }, { status: 500 })
}
