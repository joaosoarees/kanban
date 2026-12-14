import * as z from "zod";

const actorName = z.string();
const isoDate = z.iso.date().nullable();

const commented = z.object({ type: z.literal("COMMENTED"), actorName });
const cardMoved = z.object({
  type: z.literal("CARD_MOVED"),
  actorName,
  from: z.string(),
  to: z.string(),
});
const dueChanged = z.object({
  type: z.literal("DUE_CHANGED"),
  actorName,
  from: isoDate,
  to: isoDate,
});
const completionChanged = z.object({
  type: z.literal("COMPLETION_CHANGED"),
  actorName,
  completed: z.boolean(),
});

export const GROUP_EVENT_LIMIT = 20;

const at = z.iso.datetime();

const groupedEventSchema = z.discriminatedUnion("type", [
  commented.extend({ at }),
  cardMoved.extend({ at }),
  dueChanged.extend({ at }),
  completionChanged.extend({ at }),
]);

const groupSummary = {
  count: z.number().int().min(2),
  actorNames: z.array(actorName).min(1),
};

const storedGroup = z
  .object({
    ...groupSummary,
    events: z.array(groupedEventSchema).min(1).max(GROUP_EVENT_LIMIT),
  })
  .optional();

const listedGroup = z.object(groupSummary).optional();

function entrySchema<Group extends typeof storedGroup | typeof listedGroup>(
  group: Group,
) {
  return z.discriminatedUnion("type", [
    z.object({ type: z.literal("ASSIGNED"), actorName }),
    commented.extend({ group }),
    cardMoved.extend({ group }),
    dueChanged.extend({ group }),
    completionChanged.extend({ group }),
    z.object({ type: z.literal("DUE_TOMORROW") }),
    z.object({ type: z.literal("DUE_TODAY"), overdue: z.boolean() }),
  ]);
}

export const notificationSchema = entrySchema(storedGroup);

export const listedNotificationSchema = entrySchema(listedGroup);

export type GroupedEvent = z.infer<typeof groupedEventSchema>;

export const groupChangesSchema = z.object({
  changes: z.array(groupedEventSchema),
  omitted: z.number().int().min(0),
});

export type GroupChanges = z.infer<typeof groupChangesSchema>;

export type NotificationEntry = z.infer<typeof notificationSchema>;

export type ListedNotificationEntry = z.infer<typeof listedNotificationSchema>;

type ActorEntry = Extract<NotificationEntry, { actorName: string }>;

export type NotificationEvent = ActorEntry extends infer Entry
  ? Entry extends ActorEntry
    ? Omit<Entry, "actorName" | "group">
    : never
  : never;

export const NOTIFICATION_PAGE_SIZE = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
const READ_RETENTION_DAYS = 30;
const UNREAD_RETENTION_DAYS = 90;

export function notificationRetentionCutoffs(now: Date) {
  return {
    read: new Date(now.getTime() - READ_RETENTION_DAYS * DAY_MS),
    unread: new Date(now.getTime() - UNREAD_RETENTION_DAYS * DAY_MS),
  };
}

export const notificationPageSchema = z.object({
  before: z.uuid().nullable(),
});

export type NotificationItem = {
  id: string;
  entry: ListedNotificationEntry;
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

export function toListedEntry(
  entry: NotificationEntry,
): ListedNotificationEntry {
  if (!("group" in entry) || entry.group === undefined) {
    return entry;
  }
  const { events: _events, ...summary } = entry.group;
  return { ...entry, group: summary };
}

export function toGroupChanges(entry: NotificationEntry): GroupChanges | null {
  if (!("group" in entry) || entry.group === undefined) {
    return null;
  }
  const { count, events } = entry.group;
  return { changes: events.toReversed(), omitted: count - events.length };
}
