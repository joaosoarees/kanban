import {
  GROUP_EVENT_LIMIT,
  type GroupedEvent,
  type ListedNotificationEntry,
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

export type ListedGroupableEntry = Extract<
  ListedNotificationEntry,
  { type: GroupableType }
>;

type StampedEntry = { entry: GroupableEntry; at: Date };

export function isGroupableType(type: string): type is GroupableType {
  return (GROUPABLE_TYPES as readonly string[]).includes(type);
}

export function isGroupableEntry<Entry extends { type: string }>(
  entry: Entry,
): entry is Extract<Entry, { type: GroupableType }> {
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

const NAMED_ACTOR_LIMIT = 3;
const NAMED_BEFORE_OTHERS = 2;

export function summarizeActorNames(names: readonly string[]) {
  if (names.length <= NAMED_ACTOR_LIMIT) {
    return { shown: [...names], others: 0 };
  }
  return {
    shown: names.slice(0, NAMED_BEFORE_OTHERS),
    others: names.length - NAMED_BEFORE_OTHERS,
  };
}
