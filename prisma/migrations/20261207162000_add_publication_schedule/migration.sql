CREATE TYPE "PublicationScheduleState" AS ENUM ('PENDING', 'READY', 'SENDING', 'DONE', 'SENT', 'SKIPPED', 'FAILED', 'UNCERTAIN');

CREATE TABLE "PublicationSchedule" (
    "postId" TEXT NOT NULL,
    "runAt" TIMESTAMP(3) NOT NULL,
    "telegram" BOOLEAN NOT NULL,
    "state" "PublicationScheduleState" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PublicationSchedule_pkey" PRIMARY KEY ("postId")
);

CREATE INDEX "PublicationSchedule_state_runAt_idx" ON "PublicationSchedule"("state", "runAt");

ALTER TABLE "PublicationSchedule" ADD CONSTRAINT "PublicationSchedule_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
