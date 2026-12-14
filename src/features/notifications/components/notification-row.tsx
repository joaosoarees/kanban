"use client";

import Link from "next/link";
import { cn } from "cn";
import { sidebarPaths } from "@/components/sidebar/sidebar-paths";
import { formatCommentDate } from "@/features/boards/lib/comment-date";
import { cardHref } from "@/features/boards/lib/card-url";
import {
  describeNotification,
  type NotificationTone,
} from "@/features/notifications/components/notification-phrase";
import { NotificationGroupChanges } from "@/features/notifications/components/notification-group-changes";
import type { GroupChangesLoader } from "@/features/notifications/hooks/use-group-changes";
import {
  GROUP_EVENT_LIMIT,
  type NotificationItem,
} from "@/features/notifications/lib/notification";
import { isGroupableEntry } from "@/features/notifications/lib/notification-group";

const TONE_CLASSES: Record<NotificationTone, string> = {
  neutral: "bg-muted text-fg-muted group-hover:bg-muted-strong",
  success: "bg-success-bg text-success-fg",
  today: "bg-accent text-brand-fg",
  overdue: "bg-danger-bg text-danger-text",
};

type NotificationRowProps = {
  notification: NotificationItem;
  today: string | null;
  onOpen: (notificationId: string) => void;
  changes: GroupChangesLoader;
};

function groupSize({ entry }: NotificationItem) {
  return isGroupableEntry(entry) && entry.group !== undefined
    ? entry.group.count
    : null;
}

export function NotificationRow({
  notification,
  today,
  onOpen,
  changes,
}: NotificationRowProps) {
  const { card, board, workspace, read } = notification;
  const {
    icon: Icon,
    tone,
    text,
    latest,
  } = describeNotification(notification, today);
  const count = groupSize(notification);
  const href = cardHref(sidebarPaths(workspace.slug).board(board.id), card.id);

  return (
    <li>
      <Link
        href={href}
        onClick={(event) => {
          const opensElsewhere =
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0;
          if (!opensElsewhere) {
            onOpen(notification.id);
          }
        }}
        className="group flex gap-3 rounded-lg p-2.5 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden active:bg-muted-strong"
      >
        <span
          aria-hidden
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full [&>svg]:size-3.5",
            TONE_CLASSES[tone],
          )}
        >
          <Icon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 pt-[3px]">
          <span
            className={cn(
              "text-sm/5 text-pretty [&_strong]:font-medium",
              read
                ? "text-fg-muted [&_strong]:text-fg-secondary"
                : "text-fg-secondary [&_strong]:text-foreground",
            )}
          >
            {text}
          </span>
          <span
            className={cn(
              "line-clamp-2 text-sm/5 font-medium wrap-anywhere",
              read ? "text-fg-secondary" : "text-foreground",
            )}
          >
            {card.title}
          </span>
          {latest !== null && (
            <span className="line-clamp-2 text-[13px]/[18px] wrap-anywhere text-fg-muted [&_strong]:font-medium [&_strong]:text-fg-secondary">
              Última: {latest}
            </span>
          )}
          <span className="flex min-w-0 text-[13px]/[18px] whitespace-nowrap text-fg-muted">
            <span className="min-w-0 truncate">
              {workspace.name} · {board.name}
            </span>
            <span className="shrink-0">
              &nbsp;·{" "}
              {formatCommentDate(new Date(notification.createdAt), today)}
            </span>
          </span>
        </span>
        <span
          className={cn(
            "mt-[9px] size-2 shrink-0 rounded-full",
            read ? "bg-transparent" : "bg-brand dark:bg-brand-fg",
          )}
        >
          {!read && <span className="sr-only">Não lida</span>}
        </span>
      </Link>
      {count !== null && (
        <NotificationGroupChanges
          notificationId={notification.id}
          shown={Math.min(count, GROUP_EVENT_LIMIT)}
          today={today}
          loader={changes}
        />
      )}
    </li>
  );
}
