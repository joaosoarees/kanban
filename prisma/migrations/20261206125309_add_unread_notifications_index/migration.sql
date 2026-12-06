CREATE INDEX "notifications_recipientId_idx" ON "notifications"("recipientId") WHERE "readAt" IS NULL;
