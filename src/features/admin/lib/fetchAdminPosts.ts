export async function fetchAdminPosts<T>(query: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/admin/posts?${query}`, { signal })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(typeof body?.error === 'string' ? body.error : 'Не удалось загрузить посты.')
  }
  return response.json()
}
