import {
  GROUP_EVENT_LIMIT,
  type GroupedEvent,
  type NotificationEntry,
} from "@/features/notifications/lib/notification";

export const GROUPABLE_TYPES = [
  "COMMENTED",
  "CARD_MOVED",
  "DUE_CHANGED",
  "COMPLETION_CHANGED",
] as const satisfies readonly NotificationEntry["type"][];

type GroupableType = (typeof GROUPABLE_TYPES)[number];

export type GroupableEntry = Extract<
  NotificationEntry,
  { type: GroupableType }
>;

type StampedEntry = { entry: GroupableEntry; at: Date };

export function isGroupableType(type: string): type is GroupableType {
  return (GROUPABLE_TYPES as readonly string[]).includes(type);
}

export function isGroupableEntry(
  entry: NotificationEntry,
): entry is GroupableEntry {
  return isGroupableType(entry.type);
}

function eventOf({ entry, at }: StampedEntry): GroupedEvent {
  const { group: _group, ...change } = entry;
  return { ...change, at: at.toISOString() };
}

export function mergeIntoGroup(
  previous: StampedEntry,
  next: StampedEntry,
): GroupableEntry {
  const earlier = previous.entry.group ?? {
    count: 1,
    actorNames: [previous.entry.actorName],
    events: [eventOf(previous)],
  };
  const { group: _group, ...latest } = next.entry;
  const { actorName } = next.entry;
  return {
    ...latest,
    group: {
      count: earlier.count + 1,
      actorNames: earlier.actorNames.includes(actorName)
        ? earlier.actorNames
        : [...earlier.actorNames, actorName],
      events: [...earlier.events, eventOf(next)].slice(-GROUP_EVENT_LIMIT),
    },
  };
}
