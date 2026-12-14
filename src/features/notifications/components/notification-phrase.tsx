import {
  ArrowRight,
  Calendar,
  CalendarClock,
  CircleCheck,
  MessageSquare,
  RotateCcw,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { formatDueDay } from "@/features/boards/lib/card-due";
import type {
  GroupedEvent,
  NotificationItem,
} from "@/features/notifications/lib/notification";
import {
  isGroupableEntry,
  summarizeActorNames,
  type ListedGroupableEntry,
} from "@/features/notifications/lib/notification-group";

export type NotificationTone = "neutral" | "success" | "today" | "overdue";

export type NotificationPhrase = {
  icon: LucideIcon;
  tone: NotificationTone;
  text: ReactNode;
  latest: ReactNode;
};

type Change = { icon: LucideIcon; tone: NotificationTone; action: ReactNode };

function phrase(
  icon: LucideIcon,
  text: ReactNode,
  tone: NotificationTone = "neutral",
): NotificationPhrase {
  return { icon, tone, text, latest: null };
}

function dueText(from: string | null, to: string | null, today: string | null) {
  if (to === null) {
    return from === null ? (
      "removeu o prazo"
    ) : (
      <>
        removeu o prazo{" "}
        <strong className="whitespace-nowrap">
          {formatDueDay(from, today)}
        </strong>
      </>
    );
  }
  if (from === null) {
    return (
      <>
        definiu o prazo para{" "}
        <strong className="whitespace-nowrap">{formatDueDay(to, today)}</strong>
      </>
    );
  }
  return (
    <>
      mudou o prazo de{" "}
      <strong className="whitespace-nowrap">{formatDueDay(from, today)}</strong>{" "}
      para{" "}
      <strong className="whitespace-nowrap">{formatDueDay(to, today)}</strong>
    </>
  );
}

function changeOf(entry: ListedGroupableEntry, today: string | null): Change {
  if (entry.type === "COMMENTED") {
    return { icon: MessageSquare, tone: "neutral", action: "comentou" };
  }
  if (entry.type === "CARD_MOVED") {
    return {
      icon: ArrowRight,
      tone: "neutral",
      action: (
        <>
          moveu de <strong>{entry.from}</strong> para{" "}
          <strong>{entry.to}</strong>
        </>
      ),
    };
  }
  if (entry.type === "DUE_CHANGED") {
    return {
      icon: Calendar,
      tone: "neutral",
      action: dueText(entry.from, entry.to, today),
    };
  }
  return entry.completed
    ? { icon: CircleCheck, tone: "success", action: "concluiu o card" }
    : { icon: RotateCcw, tone: "neutral", action: "reabriu o card" };
}

function byActor(actorName: string, action: ReactNode) {
  return (
    <>
      <strong>{actorName}</strong> {action}
    </>
  );
}

function listNames(names: readonly string[]) {
  const { shown, others } = summarizeActorNames(names);
  const items: ReactNode[] = shown.map((name) => (
    <strong key={name}>{name}</strong>
  ));
  if (others > 0) {
    items.push(`mais ${others}`);
  }
  return items.flatMap((item, index) => {
    if (index === 0) {
      return [item];
    }
    return [index === items.length - 1 ? " e " : ", ", item];
  });
}

function describeChange(
  entry: ListedGroupableEntry,
  today: string | null,
): NotificationPhrase {
  const { icon, tone, action } = changeOf(entry, today);
  const { group } = entry;
  if (group === undefined) {
    return phrase(icon, byActor(entry.actorName, action), tone);
  }
  const alone = group.actorNames.length === 1;
  return {
    icon,
    tone,
    text: (
      <>
        {listNames(group.actorNames)} {alone ? "fez" : "fizeram"} {group.count}{" "}
        mudanças
      </>
    ),
    latest: alone ? action : byActor(entry.actorName, action),
  };
}

export function describeGroupedEvent(
  event: GroupedEvent,
  today: string | null,
): Omit<NotificationPhrase, "latest"> {
  const { icon, tone, action } = changeOf(event, today);
  return { icon, tone, text: byActor(event.actorName, action) };
}

export function describeNotification(
  { entry, dueOn }: Pick<NotificationItem, "entry" | "dueOn">,
  today: string | null,
): NotificationPhrase {
  if (isGroupableEntry(entry)) {
    return describeChange(entry, today);
  }
  if (entry.type === "ASSIGNED") {
    return phrase(
      UserRound,
      <>
        <strong>{entry.actorName}</strong> pôs você como responsável
      </>,
    );
  }
  if (entry.type === "DUE_TOMORROW") {
    return phrase(CalendarClock, "Vence amanhã");
  }
  if (!entry.overdue) {
    return phrase(CalendarClock, "Vence hoje", "today");
  }
  return phrase(
    CalendarClock,
    dueOn === null
      ? "Venceu o prazo"
      : `Venceu em ${formatDueDay(dueOn, today)}`,
    "overdue",
  );
}
