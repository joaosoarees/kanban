-- CreateEnum
CREATE TYPE "NotificationTopic" AS ENUM ('ASSIGNED', 'COMMENTS', 'CARD_CHANGES', 'DUE_REMINDERS');

-- CreateTable
CREATE TABLE "notification_mutes" (
    "userId" UUID NOT NULL,
    "topic" "NotificationTopic" NOT NULL,

    CONSTRAINT "notification_mutes_pkey" PRIMARY KEY ("userId","topic")
);

-- AddForeignKey
ALTER TABLE "notification_mutes" ADD CONSTRAINT "notification_mutes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
