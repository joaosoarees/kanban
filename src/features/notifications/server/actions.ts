"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { notificationTopicSchema } from "@/features/notifications/lib/notification-topics";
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

const topicSettingSchema = z.object({
  topic: notificationTopicSchema,
  enabled: z.boolean(),
});

export async function setNotificationTopicAction(
  topic: unknown,
  enabled: unknown,
): Promise<ActionResult> {
  const user = await requireUser();

  const setting = topicSettingSchema.safeParse({ topic, enabled });
  if (!setting.success) {
    return INVALID;
  }

  if (setting.data.enabled) {
    await db.notificationMute.deleteMany({
      where: { userId: user.id, topic: setting.data.topic },
    });
  } else {
    await db.notificationMute.createMany({
      data: [{ userId: user.id, topic: setting.data.topic }],
      skipDuplicates: true,
    });
  }
  revalidatePath("/account");
  return { status: "success", data: undefined };
}
