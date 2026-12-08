import * as z from "zod";
import {
  NotificationTopic,
  type NotificationType,
} from "@/generated/prisma/enums";

const TOPIC_OF_TYPE: Record<NotificationType, NotificationTopic> = {
  ASSIGNED: "ASSIGNED",
  COMMENTED: "COMMENTS",
  CARD_MOVED: "CARD_CHANGES",
  DUE_CHANGED: "CARD_CHANGES",
  COMPLETION_CHANGED: "CARD_CHANGES",
  DUE_TOMORROW: "DUE_REMINDERS",
  DUE_TODAY: "DUE_REMINDERS",
};

export function topicOf(type: NotificationType): NotificationTopic {
  return TOPIC_OF_TYPE[type];
}

export const notificationTopicSchema = z.enum(NotificationTopic);
