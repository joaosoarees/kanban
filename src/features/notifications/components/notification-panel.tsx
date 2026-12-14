"use client";

import { Bell, CircleAlert, Loader2, RefreshCw, Settings } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type MouseEvent, type Ref } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { PopoverTitle } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NotificationRow } from "@/features/notifications/components/notification-row";
import type { NotificationListState } from "@/features/notifications/hooks/use-notification-list";
import { NOTIFICATION_SETTINGS_ANCHOR } from "@/features/notifications/lib/notification-topics";

const SKELETON_ROWS = [
  { id: "first", lines: ["w-[70%]", "w-[90%]"], meta: "w-[55%]" },
  { id: "second", lines: ["w-[50%]", "w-[80%]"], meta: "w-[60%]" },
  { id: "third", lines: ["w-[62%]", "w-[74%]"], meta: "w-[48%]" },
  { id: "fourth", lines: ["w-[44%]", "w-[86%]"], meta: "w-[52%]" },
];

function PanelSkeleton() {
  return (
    <output className="flex flex-col gap-0.5 p-1.5">
      <span className="sr-only">Carregando as notificações…</span>
      {SKELETON_ROWS.map((row) => (
        <span key={row.id} aria-hidden className="flex gap-3 p-2.5">
          <Skeleton className="size-7 shrink-0 rounded-full bg-muted-strong" />
          <span className="flex flex-1 flex-col gap-2 pt-1">
            {row.lines.map((width) => (
              <Skeleton
                key={width}
                className={`h-3 ${width} bg-muted-strong`}
              />
            ))}
            <Skeleton className={`h-2.5 ${row.meta} bg-muted-strong`} />
          </span>
        </span>
      ))}
    </output>
  );
}

function PanelFailure({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-3 px-10 text-center"
    >
      <p className="text-sm/[21px] text-fg-secondary">
        Não foi possível carregar as notificações.
      </p>
      <Button variant="outline" onClick={onRetry} className="h-11 sm:h-9">
        <RefreshCw aria-hidden />
        Tentar de novo
      </Button>
    </div>
  );
}

function useFocusFirstOlder(list: NotificationListState) {
  const listRef = useRef<HTMLUListElement>(null);
  const olderButtonRef = useRef<HTMLButtonElement>(null);
  const firstOlderRef = useRef<number | null>(null);
  const shown = list.notifications.length;
  const isLoading = list.older === "loading";

  useEffect(() => {
    const index = firstOlderRef.current;
    if (index === null || isLoading) {
      return;
    }
    firstOlderRef.current = null;
    const rows = listRef.current;
    const focused = document.activeElement;
    if (rows === null) {
      return;
    }
    const keptFocus =
      focused === null ||
      focused === olderButtonRef.current ||
      focused.contains(rows);
    if (keptFocus) {
      rows.children[index]?.querySelector("a")?.focus();
    }
  }, [isLoading]);

  return {
    listRef,
    olderButtonRef,
    loadOlder: () => {
      firstOlderRef.current = shown;
      void list.loadOlder();
    },
  };
}

function OlderButton({
  list,
  ref,
  onLoad,
}: {
  list: NotificationListState;
  ref: Ref<HTMLButtonElement>;
  onLoad: () => void;
}) {
  const isLoading = list.older === "loading";
  return (
    <li className="flex flex-wrap items-center justify-center gap-2.5 pt-1 pb-2.5">
      <Button
        ref={ref}
        variant="outline"
        disabled={isLoading}
        focusableWhenDisabled
        onClick={onLoad}
        className="h-11 min-w-[132px] text-[13px] aria-disabled:pointer-events-none aria-disabled:opacity-50 sm:h-8"
      >
        {isLoading && (
          <Loader2
            aria-hidden
            className="animate-spin motion-reduce:animate-none"
          />
        )}
        {isLoading ? "Carregando…" : "Ver anteriores"}
      </Button>
      {list.older === "failed" && (
        <span
          role="alert"
          className="flex items-center gap-1.5 text-[13px] text-danger-text"
        >
          <CircleAlert aria-hidden className="size-3.5 shrink-0" />
          Não foi possível carregar.
        </span>
      )}
    </li>
  );
}

type NotificationPanelProps = {
  list: NotificationListState;
  today: string | null;
  onOpenItem: (notificationId: string) => void;
  onOpenSettings: () => void;
};

function opensInPlace(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function SettingsLink({ onOpen }: { onOpen: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            href={`/account#${NOTIFICATION_SETTINGS_ANCHOR}`}
            aria-label="Configurar notificações"
            onClick={(event) => {
              if (opensInPlace(event)) {
                onOpen();
              }
            }}
            className="flex size-11 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden active:bg-muted-strong sm:size-8"
          />
        }
      >
        <Settings aria-hidden className="size-[18px] sm:size-4" />
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        Configurar notificações
      </TooltipContent>
    </Tooltip>
  );
}

function PanelBody({ list, today, onOpenItem }: NotificationPanelProps) {
  const { listRef, olderButtonRef, loadOlder } = useFocusFirstOlder(list);
  if (list.status === "idle" || list.status === "loading") {
    return <PanelSkeleton />;
  }
  if (list.status === "failed") {
    return <PanelFailure onRetry={list.retry} />;
  }
  if (list.notifications.length === 0) {
    return (
      <EmptyState
        framed={false}
        icon={Bell}
        headingLevel="h3"
        title="Nenhuma notificação ainda"
        description="Você recebe um aviso quando vira responsável por um card, quando alguém comenta ou muda um card seu e quando o prazo dele chega."
      />
    );
  }
  return (
    <ul
      ref={listRef}
      className="flex min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1.5"
    >
      {list.notifications.map((notification) => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          today={today}
          onOpen={onOpenItem}
          changes={list}
        />
      ))}
      {list.hasOlder && (
        <OlderButton list={list} ref={olderButtonRef} onLoad={loadOlder} />
      )}
    </ul>
  );
}

export function NotificationPanel(props: NotificationPanelProps) {
  const { list, onOpenSettings } = props;
  const cannotMarkAll = list.status !== "ready" || !list.hasUnread;
  return (
    <>
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border pr-2 pl-4">
        <PopoverTitle className="text-[15px] font-semibold">
          Notificações
        </PopoverTitle>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-disabled={cannotMarkAll}
            onClick={() => {
              if (!cannotMarkAll) {
                void list.markAllRead();
              }
            }}
            className="h-8 cursor-pointer rounded-md px-2 text-[13px] font-medium whitespace-nowrap text-brand-fg not-aria-disabled:hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden not-aria-disabled:active:bg-muted-strong aria-disabled:cursor-default aria-disabled:text-muted-foreground"
          >
            Marcar todas como lidas
          </button>
          <SettingsLink onOpen={onOpenSettings} />
        </div>
      </div>
      {list.markAllFailed && (
        <p
          role="alert"
          className="flex shrink-0 items-center gap-1.5 px-4 pt-2.5 text-[13px] text-danger-text"
        >
          <CircleAlert aria-hidden className="size-3.5 shrink-0" />
          Não foi possível marcar. Tente de novo.
        </p>
      )}
      <PanelBody {...props} />
    </>
  );
}
