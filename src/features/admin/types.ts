export type AdminPostStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED'
export type ArchiveSort = 'publishedAt' | 'title' | 'viewCount'
export const ARCHIVE_POST_LIMIT = 100
export const ARCHIVE_PAGE_SIZE = 25

export interface EditTaxonomy {
  categories: { id: string; name: string; slug: string }[]
  tags: { id: string; name: string; slug: string }[]
}

export interface BulkPostEdit {
  postIds: string[]
  categoryId: string | null
  tagIds: string[]
}

export interface AdminPostSocialLink {
  id: string
  socialId: string
  url: string
  social: { name: string }
}

export interface AdminPost {
  id: string
  title: string
  slug: string
  status: AdminPostStatus
  scheduledChannels?: string[]
  scheduledAt: string | null   // ISO 8601
  publishedAt: string | null   // ISO 8601
  coverImageKey: string | null
  viewCount: number
  updatedAt: string | null      // ISO 8601
  categories: { name: string; slug: string }[]
  tags?: { id?: string; name: string }[]
  socialLinks?: AdminPostSocialLink[]
}
