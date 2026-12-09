BEGIN;

ALTER TABLE "Social" ADD COLUMN "crossPostingEnabled" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Social" SET "crossPostingEnabled" = true WHERE "type" = 'CROSS_POSTING';

-- Only merge explicitly suffixed manual aliases into their exact base slug.
CREATE TEMP TABLE service_aliases ON COMMIT DROP AS
SELECT alias."id" AS alias_id, base."id" AS base_id
FROM "Social" alias
JOIN "Social" base ON alias."slug" = base."slug" || '-after'
WHERE alias."type" = 'AFTER_POSTING'
  AND base."slug" NOT LIKE '%-after'
  AND alias."apiToken" IS NULL AND alias."config" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "PublicationDelivery" d WHERE d."slug" = alias."slug")
  AND NOT EXISTS (SELECT 1 FROM "PublicationSchedule" s WHERE alias."slug" = ANY(s."channels"));

UPDATE "Social" base
SET "iconUrl" = COALESCE(NULLIF(base."iconUrl", ''), alias."iconUrl")
FROM service_aliases m JOIN "Social" alias ON alias."id" = m.alias_id
WHERE base."id" = m.base_id;

-- Keep link IDs when there is no competing row.
UPDATE "SocialLink" link SET "socialId" = m.base_id
FROM service_aliases m
WHERE link."socialId" = m.alias_id
  AND NOT EXISTS (SELECT 1 FROM "SocialLink" other WHERE other."postId" = link."postId" AND other."socialId" = m.base_id);

-- Combine compatible receipts. Leave distinct URLs, external IDs or metadata available for manual review.
WITH merged AS (
  UPDATE "SocialLink" base SET
    "url" = COALESCE(NULLIF(base."url", ''), alias."url"),
    "externalId" = COALESCE(base."externalId", alias."externalId"),
    "purpose" = COALESCE(base."purpose", alias."purpose"),
    "error" = COALESCE(base."error", alias."error"),
    "createdAt" = LEAST(base."createdAt", alias."createdAt")
  FROM service_aliases m JOIN "SocialLink" alias ON alias."socialId" = m.alias_id
  WHERE base."socialId" = m.base_id AND base."postId" = alias."postId"
    AND (base."url" = '' OR alias."url" = '' OR base."url" = alias."url")
    AND (base."externalId" IS NULL OR alias."externalId" IS NULL OR base."externalId" = alias."externalId")
    AND (base."purpose" IS NULL OR alias."purpose" IS NULL OR base."purpose" = alias."purpose")
    AND (base."error" IS NULL OR alias."error" IS NULL OR base."error" = alias."error")
  RETURNING alias."id"
)
DELETE FROM "SocialLink" WHERE "id" IN (SELECT "id" FROM merged);

DELETE FROM "Social" alias USING service_aliases m
WHERE alias."id" = m.alias_id
  AND NOT EXISTS (SELECT 1 FROM "SocialLink" link WHERE link."socialId" = alias."id");

ALTER TABLE "Social" DROP COLUMN "type";
DROP TYPE "SocialType";

COMMIT;
