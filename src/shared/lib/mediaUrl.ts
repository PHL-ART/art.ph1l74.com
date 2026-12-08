export function getMediaUrl(key: string, base: string): string {
  if (/^https?:\/\//i.test(key)) {
    return key.replace(/^https?:\/\/s3\.firstvds\.ru(?=\/|$)/i, 'https://firsts3.ru')
  }
  if (!base || !key) return ''
  return `${base.replace(/\/+$/, '')}/${key.replace(/^\/+/, '')}`
}
