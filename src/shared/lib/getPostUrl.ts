import { getMediaUrl } from './mediaUrl'

export function getMediaBaseUrl(): string {
  const endpoint = process.env.S3_ENDPOINT
  const bucket = process.env.S3_BUCKET
  return endpoint && bucket ? `https://${endpoint}/${bucket}` : ''
}

export function getPostUrl(s3Key: string): string {
  const url = getMediaUrl(s3Key, getMediaBaseUrl())
  if (!url) throw new Error('S3_ENDPOINT and S3_BUCKET environment variables must be set')
  return url
}
