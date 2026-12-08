export interface CrossPostPayload {
  title: string
  text: string
  tags: string[]      // raw tag slugs from DB
  imageUrls: string[] // full S3 URLs, max 10
  postUrl: string     // canonical public article URL
}

export interface SocialConfig {
  apiToken: string
  config: Record<string, string>
}

export interface CrossPostResult {
  slug: string
  success: boolean
  pending?: boolean
  externalUrl?: string
  externalId?: string
  alreadyLinked?: boolean
  deliveryUncertain?: boolean
  error?: string
}

export interface CrossPostProvider {
  slug: string
  post(payload: CrossPostPayload, config: SocialConfig): Promise<CrossPostResult>
}
