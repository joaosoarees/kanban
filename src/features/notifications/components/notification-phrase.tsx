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
import type { NotificationItem } from "@/features/notifications/lib/notification";

export type NotificationTone = "neutral" | "success" | "today" | "overdue";

export type NotificationPhrase = {
  icon: LucideIcon;
  tone: NotificationTone;
  text: ReactNode;
};

function phrase(
  icon: LucideIcon,
  text: ReactNode,
  tone: NotificationTone = "neutral",
): NotificationPhrase {
  return { icon, tone, text };
}

function dueText(from: string | null, to: string | null, today: string | null) {
  if (to === null) {
    return from === null ? (
      "removeu o prazo"
    ) : (
      <>
        removeu o prazo <strong>{formatDueDay(from, today)}</strong>
      </>
    );
  }
  if (from === null) {
    return (
      <>
        definiu o prazo para <strong>{formatDueDay(to, today)}</strong>
      </>
    );
  }
  return (
    <>
      mudou o prazo de <strong>{formatDueDay(from, today)}</strong> para{" "}
      <strong>{formatDueDay(to, today)}</strong>
    </>
  );
}

export function describeNotification(
  { entry, dueOn }: Pick<NotificationItem, "entry" | "dueOn">,
  today: string | null,
): NotificationPhrase {
  if (entry.type === "ASSIGNED") {
    return phrase(
      UserRound,
      <>
        <strong>{entry.actorName}</strong> pôs você como responsável
      </>,
    );
  }
  if (entry.type === "COMMENTED") {
    return phrase(
      MessageSquare,
      <>
        <strong>{entry.actorName}</strong> comentou
      </>,
    );
  }
  if (entry.type === "CARD_MOVED") {
    return phrase(
      ArrowRight,
      <>
        <strong>{entry.actorName}</strong> moveu de{" "}
        <strong>{entry.from}</strong> para <strong>{entry.to}</strong>
      </>,
    );
  }
  if (entry.type === "DUE_CHANGED") {
    return phrase(
      Calendar,
      <>
        <strong>{entry.actorName}</strong>{" "}
        {dueText(entry.from, entry.to, today)}
      </>,
    );
  }
  if (entry.type === "COMPLETION_CHANGED") {
    return entry.completed
      ? phrase(
          CircleCheck,
          <>
            <strong>{entry.actorName}</strong> concluiu o card
          </>,
          "success",
        )
      : phrase(
          RotateCcw,
          <>
            <strong>{entry.actorName}</strong> reabriu o card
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
