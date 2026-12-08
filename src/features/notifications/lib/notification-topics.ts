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

export type NotificationTopicSetting = {
  topic: NotificationTopic;
  name: string;
  description: string;
};

export const NOTIFICATION_TOPIC_SETTINGS: readonly NotificationTopicSetting[] =
  [
    {
      topic: "ASSIGNED",
      name: "Virei responsável",
      description: "Quando alguém põe você como responsável por um card.",
    },
    {
      topic: "COMMENTS",
      name: "Comentários",
      description: "Quando alguém comenta num card em que você é responsável.",
    },
    {
      topic: "CARD_CHANGES",
      name: "Mudanças no card",
      description:
        "Quando alguém move, muda o prazo, conclui ou reabre um card em que você é responsável.",
    },
    {
      topic: "DUE_REMINDERS",
      name: "Avisos de prazo",
      description:
        "Na véspera do prazo, no dia e por até 7 dias depois, nos cards em que você é responsável.",
    },
  ];

export const NOTIFICATION_SETTINGS_ANCHOR = "notificacoes";

export const NOTIFICATION_SETTINGS_OPEN_EVENT = "notification-settings-open";
