import * as z from "zod";

const actorName = z.string();
const isoDate = z.iso.date().nullable();

export const notificationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ASSIGNED"), actorName }),
  z.object({ type: z.literal("COMMENTED"), actorName }),
  z.object({
    type: z.literal("CARD_MOVED"),
    actorName,
    from: z.string(),
    to: z.string(),
  }),
  z.object({
    type: z.literal("DUE_CHANGED"),
    actorName,
    from: isoDate,
    to: isoDate,
  }),
  z.object({
    type: z.literal("COMPLETION_CHANGED"),
    actorName,
    completed: z.boolean(),
  }),
  z.object({ type: z.literal("DUE_TOMORROW") }),
  z.object({ type: z.literal("DUE_TODAY"), overdue: z.boolean() }),
]);

export type NotificationEntry = z.infer<typeof notificationSchema>;

type ActorEntry = Extract<NotificationEntry, { actorName: string }>;

export type NotificationEvent = ActorEntry extends infer Entry
  ? Entry extends ActorEntry
    ? Omit<Entry, "actorName">
    : never
  : never;
