import "server-only";
import type { NotificationEvent } from "@/features/notifications/lib/notification";
import type { Prisma } from "@/generated/prisma/client";

type Notice = {
  actorId: string;
  recipientId: string | null;
  cardId: string;
  event: NotificationEvent;
};

export async function notify(
  tx: Prisma.TransactionClient,
  { actorId, recipientId, cardId, event: { type, ...data } }: Notice,
) {
  if (recipientId === null || recipientId === actorId) {
    return;
  }
  const actor = await tx.user.findUniqueOrThrow({
    where: { id: actorId },
    select: { name: true },
  });
  await tx.notification.create({
    data: {
      recipientId,
      cardId,
      actorId,
      type,
      data: { ...data, actorName: actor.name },
    },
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
