BEGIN;
ALTER TABLE "PublicationSchedule" ADD COLUMN "channels" TEXT[] DEFAULT ARRAY[]::TEXT[];
UPDATE "PublicationSchedule" SET "channels" = ARRAY['telegram'] WHERE "telegram";

CREATE TABLE "PublicationDelivery" (
    "postId" TEXT NOT NULL REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "slug" TEXT NOT NULL,
    "state" "PublicationScheduleState" NOT NULL DEFAULT 'READY',
    "error" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    PRIMARY KEY ("postId", "slug")
);
CREATE INDEX "PublicationDelivery_state_updatedAt_idx" ON "PublicationDelivery"("state", "updatedAt");

-- Keep legacy deliveries out of the automatic queue.
INSERT INTO "PublicationDelivery" ("postId", "slug", "state", "error", "updatedAt")
SELECT s."postId", 'telegram',
    CASE
        WHEN s."state" IN ('SENT', 'SKIPPED', 'FAILED', 'UNCERTAIN') THEN s."state"
        WHEN l."url" ~ '^https?://' THEN 'SKIPPED'::"PublicationScheduleState"
        WHEN l."externalId" IS NOT NULL THEN 'SENT'::"PublicationScheduleState"
        ELSE 'UNCERTAIN'::"PublicationScheduleState"
    END,
    s."error", s."updatedAt"
FROM "PublicationSchedule" s
JOIN "Post" p ON p."id" = s."postId"
LEFT JOIN "Social" c ON c."slug" = 'telegram'
LEFT JOIN "SocialLink" l ON l."postId" = s."postId" AND l."socialId" = c."id"
WHERE s."telegram" AND (s."state" <> 'PENDING' OR p."status" = 'PUBLISHED');

ALTER TABLE "PublicationSchedule" DROP COLUMN "telegram";
COMMIT;
