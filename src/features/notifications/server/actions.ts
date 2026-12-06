"use server";

import * as z from "zod";
import { visibleTo } from "@/features/notifications/server/queries";
import { INVALID, type ActionResult } from "@/lib/action-result";
import { db } from "@/server/db";
import { requireUser } from "@/server/session";

export async function markNotificationReadAction(
  notificationId: unknown,
): Promise<ActionResult> {
  const user = await requireUser();

  const id = z.uuid().safeParse(notificationId);
  if (!id.success) {
    return INVALID;
  }

  await db.notification.updateMany({
    where: { ...visibleTo(user.id), id: id.data, readAt: null },
    data: { readAt: new Date() },
  });
  return { status: "success", data: undefined };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const user = await requireUser();

  await db.notification.updateMany({
    where: { ...visibleTo(user.id), readAt: null },
    data: { readAt: new Date() },
  });
  return { status: "success", data: undefined };
}
