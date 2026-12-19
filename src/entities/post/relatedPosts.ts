import { prisma } from '@/shared/lib/prisma'
import type { PostPreview } from './types'

export type RelatedPost = Pick<PostPreview, 'id' | 'slug' | 'title' | 'coverImageKey'>

export function getRelatedPosts(postId: string) {
  // Limit the query to prominent words. Repeated words break ties within each section.
  return prisma.$queryRaw<RelatedPost[]>`
    WITH source_terms AS (
      SELECT lexeme,
        CASE WHEN 'A' = ANY(weights) THEN 4 WHEN 'B' = ANY(weights) THEN 2 ELSE 1 END AS weight
      FROM "Post" source
      CROSS JOIN LATERAL unnest(phl_article_search_vector(source.title, source.body))
      WHERE source.id = ${postId}
        AND length(lexeme) >= 3 AND lexeme COLLATE "C" ~ '^[A-Za-zА-Яа-яЁё]+$'
      ORDER BY weight DESC, cardinality(positions) DESC, length(lexeme) DESC, lexeme
      LIMIT 18
    ), search_query AS (
      SELECT string_agg(quote_literal(lexeme), ' | ')::tsquery AS query FROM source_terms
    ), tag_matches AS (
      SELECT candidate."A" AS id, count(*) AS shared_tags
      FROM "_PostTags" source
      JOIN "_PostTags" candidate ON candidate."B" = source."B"
      WHERE source."A" = ${postId} AND candidate."A" <> ${postId}
      GROUP BY candidate."A"
    ), candidates AS (
      SELECT post.id
      FROM "Post" post CROSS JOIN search_query
      WHERE post.status = 'PUBLISHED' AND post.format = 'ARTICLE' AND post.id <> ${postId}
        AND phl_article_search_vector(post.title, post.body) @@ search_query.query
      UNION
      SELECT id FROM tag_matches
    ), scored AS (
      SELECT post.id, post.slug, post.title, post."coverImageKey", post."publishedAt",
        coalesce(similarity.score, 0) + 8 * coalesce(tag_matches.shared_tags, 0) AS score
      FROM candidates
      JOIN "Post" post ON post.id = candidates.id
      LEFT JOIN tag_matches ON tag_matches.id = post.id
      CROSS JOIN LATERAL (
        SELECT sum(source_terms.weight *
          CASE WHEN 'A' = ANY(words.weights) THEN 3 WHEN 'B' = ANY(words.weights) THEN 2 ELSE 1 END
        ) AS score
        FROM unnest(phl_article_search_vector(post.title, post.body)) AS words
        JOIN source_terms USING (lexeme)
      ) similarity
      WHERE post.status = 'PUBLISHED' AND post.format = 'ARTICLE'
    ), matches AS (
      SELECT * FROM scored WHERE score >= 6
      ORDER BY score DESC, "publishedAt" DESC NULLS LAST, id
      LIMIT 3
    ), fallback AS (
      SELECT post.id, post.slug, post.title, post."coverImageKey", post."publishedAt", 0 AS score
      FROM "Post" post
      WHERE post.status = 'PUBLISHED' AND post.format = 'ARTICLE' AND post.id <> ${postId}
        AND NOT EXISTS (SELECT 1 FROM matches WHERE matches.id = post.id)
        AND EXISTS (
          SELECT 1 FROM "_PostCategories" source
          JOIN "_PostCategories" candidate ON candidate."A" = source."A"
          WHERE source."B" = ${postId} AND candidate."B" = post.id
        )
      ORDER BY post."publishedAt" DESC NULLS LAST, post.id
      LIMIT (SELECT greatest(0, 2 - count(*)) FROM matches)
    )
    SELECT id, slug, title, "coverImageKey"
    FROM (SELECT * FROM matches UNION ALL SELECT * FROM fallback) related
    ORDER BY score DESC, "publishedAt" DESC NULLS LAST, id
  `
}
