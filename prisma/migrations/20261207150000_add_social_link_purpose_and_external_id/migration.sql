CREATE TYPE "SocialLinkPurpose" AS ENUM ('ORIGINAL', 'ANNOUNCEMENT');

ALTER TABLE "SocialLink" ADD COLUMN "purpose" "SocialLinkPurpose",
ADD COLUMN "externalId" TEXT;
