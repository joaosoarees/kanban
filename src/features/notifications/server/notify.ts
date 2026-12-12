import "server-only";
import {
  parseNotification,
  type NotificationEntry,
  type NotificationEvent,
} from "@/features/notifications/lib/notification";
import {
  GROUPABLE_TYPES,
  isGroupableEntry,
  mergeIntoGroup,
} from "@/features/notifications/lib/notification-group";
import { topicOf } from "@/features/notifications/lib/notification-topics";
import type { NotificationTopic, Prisma } from "@/generated/prisma/client";

type Notice = {
  actorId: string;
  recipientId: string | null;
  cardId: string;
  event: NotificationEvent;
};

export async function isTopicMuted(
  tx: Prisma.TransactionClient,
  userId: string,
  topic: NotificationTopic,
) {
  const mute = await tx.notificationMute.findUnique({
    where: { userId_topic: { userId, topic } },
    select: { userId: true },
  });
  return mute !== null;
}

async function findOpenGroup(
  tx: Prisma.TransactionClient,
  recipientId: string,
  cardId: string,
) {
  const rows = await tx.$queryRaw<
    { id: string; type: string; data: unknown; createdAt: Date }[]
  >`
    SELECT id, type::text AS type, data, "createdAt" AS "createdAt"
    FROM notifications
    WHERE "recipientId" = ${recipientId}::uuid
      AND "cardId" = ${cardId}::uuid
      AND "readAt" IS NULL
      AND type = ANY(${[...GROUPABLE_TYPES]}::"NotificationType"[])
    ORDER BY id DESC
    LIMIT 1
    FOR UPDATE
  `;
  const open = rows.at(0);
  if (open === undefined) {
    return null;
  }
  const entry = parseNotification(open.type, open.data);
  if (entry === null || !isGroupableEntry(entry)) {
    return null;
  }
  return { id: open.id, entry, at: open.createdAt };
}

export async function notify(
  tx: Prisma.TransactionClient,
  { actorId, recipientId, cardId, event }: Notice,
) {
  if (recipientId === null || recipientId === actorId) {
    return;
  }
  if (await isTopicMuted(tx, recipientId, topicOf(event.type))) {
    return;
  }
  const actor = await tx.user.findUniqueOrThrow({
    where: { id: actorId },
    select: { name: true },
  });
  const latest: NotificationEntry = { ...event, actorName: actor.name };
  const at = new Date();

  let entry = latest;
  if (isGroupableEntry(latest)) {
    const open = await findOpenGroup(tx, recipientId, cardId);
    if (open !== null) {
      await tx.notification.delete({
        where: { id: open.id },
        select: { id: true },
      });
      entry = mergeIntoGroup(open, { entry: latest, at });
    }
  }

  const { type, ...data } = entry;
  await tx.notification.create({
    data: { recipientId, cardId, actorId, type, data, createdAt: at },
    select: { id: true },
  });
}

export async function settleDueReminders(
  tx: Prisma.TransactionClient,
  cardId: string,
) {
  await tx.notification.updateMany({
    where: {
      cardId,
      type: { in: ["DUE_TOMORROW", "DUE_TODAY"] },
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}
