CREATE FUNCTION phl_article_search_vector(title text, body jsonb)
RETURNS tsvector
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$
  SELECT
    setweight(to_tsvector('pg_catalog.russian', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('pg_catalog.russian', coalesce(
      (array_agg(content ORDER BY is_lead DESC, position) FILTER (WHERE is_text))[1], ''
    )), 'B') ||
    to_tsvector('pg_catalog.russian', coalesce(string_agg(content, ' ' ORDER BY position), ''))
  FROM (
    SELECT position, block->>'type' = 'text' AS is_text,
      (block->>'isLead' IS NOT DISTINCT FROM 'true') AS is_lead,
      CASE block->>'type'
        WHEN 'text' THEN regexp_replace(
          regexp_replace(block->>'html', '<[^>]*>', ' ', 'g'),
          '&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z]+);', ' ', 'g'
        )
        WHEN 'heading' THEN block->>'text'
      END AS content
    FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(body) = 'array' THEN body
        WHEN jsonb_typeof(body->'blocks') = 'array' THEN body->'blocks'
        ELSE '[]'::jsonb
      END
    ) WITH ORDINALITY AS blocks(block, position)
  ) AS article_blocks
$$;

CREATE INDEX "Post_related_search_idx"
  ON "Post" USING GIN (phl_article_search_vector("title", "body"))
  WHERE "status" = 'PUBLISHED' AND "format" = 'ARTICLE';
