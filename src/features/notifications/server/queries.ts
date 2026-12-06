import "server-only";
import { isoDateOf } from "@/features/boards/lib/card-activity";
import { addDays } from "@/features/boards/lib/card-due";
import {
  dueReminderFor,
  OVERDUE_REMINDER_DAYS,
} from "@/features/notifications/lib/due-reminders";
import {
  NOTIFICATION_PAGE_SIZE,
  parseNotification,
  type NotificationPage,
} from "@/features/notifications/lib/notification";
import { db } from "@/server/db";
import { isForeignKeyViolation } from "@/server/prisma-errors";

function utcDate(day: string) {
  return new Date(`${day}T00:00:00Z`);
}

export function visibleTo(userId: string) {
  return {
    recipientId: userId,
    card: {
      column: { board: { workspace: { memberships: { some: { userId } } } } },
    },
  };
}

async function createDueReminders(userId: string, today: string) {
  const cards = await db.card.findMany({
    where: {
      assigneeId: userId,
      completedAt: null,
      dueOn: {
        gte: utcDate(addDays(today, -OVERDUE_REMINDER_DAYS)),
        lte: utcDate(addDays(today, 1)),
      },
    },
    select: { id: true, dueOn: true },
  });

  const reminders = cards.flatMap(({ id, dueOn }) => {
    const day = isoDateOf(dueOn);
    const reminder = day === null ? null : dueReminderFor(day, today);
    if (reminder === null || dueOn === null) {
      return [];
    }
    const { type, ...data } = reminder;
    return [{ recipientId: userId, cardId: id, type, dueOn, data }];
  });
  if (reminders.length === 0) {
    return;
  }

  try {
    await db.notification.createMany({
      data: reminders,
      skipDuplicates: true,
    });
  } catch (error) {
    if (!isForeignKeyViolation(error, "notifications_cardId_fkey")) {
      throw error;
    }
  }
}

export async function countUnreadNotifications(userId: string, today: string) {
  await createDueReminders(userId, today);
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
            entry,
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
