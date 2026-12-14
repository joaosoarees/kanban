import "server-only";
import { isoDateOf } from "@/features/boards/lib/card-activity";
import { addDays } from "@/features/boards/lib/card-due";
import {
  dueReminderFor,
  OVERDUE_REMINDER_DAYS,
} from "@/features/notifications/lib/due-reminders";
import {
  NOTIFICATION_PAGE_SIZE,
  notificationRetentionCutoffs,
  parseNotification,
  toGroupChanges,
  toListedEntry,
  type GroupChanges,
  type NotificationPage,
} from "@/features/notifications/lib/notification";
import { isTopicMuted } from "@/features/notifications/server/notify";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { transact } from "@/server/transaction";

export function visibleTo(userId: string) {
  return {
    recipientId: userId,
    card: {
      column: { board: { workspace: { memberships: { some: { userId } } } } },
    },
  };
}

async function createDueReminders(
  tx: Prisma.TransactionClient,
  userId: string,
  today: string,
) {
  if (await isTopicMuted(tx, userId, "DUE_REMINDERS")) {
    return;
  }
  const cards = await tx.$queryRaw<{ id: string; dueOn: Date }[]>`
    SELECT id, "dueOn" AS "dueOn"
    FROM cards
    WHERE "assigneeId" = ${userId}::uuid
      AND "completedAt" IS NULL
      AND "dueOn" BETWEEN ${addDays(today, -OVERDUE_REMINDER_DAYS)}::date
        AND ${addDays(today, 1)}::date
    ORDER BY id
    FOR SHARE
  `;

  const reminders = cards.flatMap(({ id, dueOn }) => {
    const day = isoDateOf(dueOn);
    const reminder = day === null ? null : dueReminderFor(day, today);
    if (reminder === null) {
      return [];
    }
    const { type, ...data } = reminder;
    return [{ recipientId: userId, cardId: id, type, dueOn, data }];
  });
  if (reminders.length > 0) {
    await tx.notification.createMany({
      data: reminders,
      skipDuplicates: true,
    });
  }
}

async function deleteExpiredNotifications(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const cutoffs = notificationRetentionCutoffs(new Date());
  await tx.notification.deleteMany({
    where: {
      recipientId: userId,
      createdAt: { lt: cutoffs.read },
      OR: [{ readAt: { not: null } }, { createdAt: { lt: cutoffs.unread } }],
    },
  });
}

export async function countUnreadNotifications(userId: string, today: string) {
  await transact(async (tx) => deleteExpiredNotifications(tx, userId));
  await transact(async (tx) => createDueReminders(tx, userId, today));
  return db.notification.count({
    where: { ...visibleTo(userId), readAt: null },
  });
}

export async function getNotifications(
  userId: string,
  before: string | null,
): Promise<NotificationPage> {
  const rows = await db.notification.findMany({
    where: {
      ...visibleTo(userId),
      ...(before === null ? {} : { id: { lt: before } }),
    },
    orderBy: { id: "desc" },
    take: NOTIFICATION_PAGE_SIZE + 1,
    select: {
      id: true,
      type: true,
      data: true,
      dueOn: true,
      readAt: true,
      createdAt: true,
      card: {
        select: {
          id: true,
          title: true,
          column: {
            select: {
              board: {
                select: {
                  id: true,
                  name: true,
                  workspace: { select: { slug: true, name: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const page = rows.slice(0, NOTIFICATION_PAGE_SIZE);
  const last = page.at(-1);
  return {
    notifications: page.flatMap(
      ({ id, type, data, dueOn, readAt, createdAt, card }) => {
        const entry = parseNotification(type, data);
        if (entry === null) {
          console.error(`Skipped notification ${id} (${type}): invalid data`);
          return [];
        }
        const { board } = card.column;
        return [
          {
            id,
            entry: toListedEntry(entry),
            dueOn: isoDateOf(dueOn),
            read: readAt !== null,
            createdAt: createdAt.toISOString(),
            card: { id: card.id, title: card.title },
            board: { id: board.id, name: board.name },
            workspace: board.workspace,
          },
        ];
      },
    ),
    nextCursor: rows.length > NOTIFICATION_PAGE_SIZE && last ? last.id : null,
  };
}

export async function getGroupChanges(
  userId: string,
  notificationId: string,
): Promise<GroupChanges | null> {
  const row = await db.notification.findUnique({
    where: { id: notificationId, ...visibleTo(userId) },
    select: { type: true, data: true },
  });
  if (row === null) {
    return null;
  }
  const entry = parseNotification(row.type, row.data);
  if (entry === null) {
    console.error(
      `Skipped notification ${notificationId} (${row.type}): invalid data`,
    );
    return null;
  }
  return toGroupChanges(entry);
}

export async function getMutedTopics(userId: string) {
  const mutes = await db.notificationMute.findMany({
    where: { userId },
    select: { topic: true },
  });
  return mutes.map((mute) => mute.topic);
}
