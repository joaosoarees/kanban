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

export const NOTIFICATION_PAGE_SIZE = 30;

export const notificationPageSchema = z.object({
  before: z.uuid().nullable(),
});

export type NotificationItem = {
  id: string;
  entry: NotificationEntry;
  dueOn: string | null;
  read: boolean;
  createdAt: string;
  card: { id: string; title: string };
  board: { id: string; name: string };
  workspace: { slug: string; name: string };
};

export type NotificationPage = {
  notifications: NotificationItem[];
  nextCursor: string | null;
};

const notificationData = z.record(z.string(), z.unknown());

export function parseNotification(type: string, data: unknown) {
  const fields = notificationData.safeParse(data);
  if (!fields.success) {
    return null;
  }
  const entry = notificationSchema.safeParse({ ...fields.data, type });
  return entry.success ? entry.data : null;
}
