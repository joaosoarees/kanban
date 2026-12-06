-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ASSIGNED', 'COMMENTED', 'CARD_MOVED', 'DUE_CHANGED', 'COMPLETION_CHANGED', 'DUE_TOMORROW', 'DUE_TODAY');

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "recipientId" UUID NOT NULL,
    "cardId" UUID NOT NULL,
    "actorId" UUID,
    "type" "NotificationType" NOT NULL,
    "data" JSONB NOT NULL,
    "dueOn" DATE,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_recipientId_id_idx" ON "notifications"("recipientId", "id");

-- CreateIndex
CREATE INDEX "notifications_cardId_idx" ON "notifications"("cardId");

-- CreateIndex
CREATE INDEX "notifications_actorId_idx" ON "notifications"("actorId");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_recipientId_cardId_type_dueOn_key" ON "notifications"("recipientId", "cardId", "type", "dueOn");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddCheckConstraint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_dueOn_check" CHECK (("dueOn" IS NOT NULL) = ("type" IN ('DUE_TOMORROW', 'DUE_TODAY')));
