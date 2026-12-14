"use client";

import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Info,
  Loader2,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCommentDate } from "@/features/boards/lib/comment-date";
import { describeGroupedEvent } from "@/features/notifications/components/notification-phrase";
import type {
  GroupChangesLoader,
  GroupChangesResult,
} from "@/features/notifications/hooks/use-group-changes";
import type { GroupChanges } from "@/features/notifications/lib/notification";

const BUTTON_CLASSES =
  "-ml-2 inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[13px] font-medium whitespace-nowrap text-brand-fg focus-visible:outline-hidden hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted-strong sm:h-8 [&>svg]:size-3.5 [&>svg]:shrink-0";

const SKELETON_WIDTHS = ["w-[88%]", "w-[64%]", "w-[76%]"];

function ChangesSkeleton() {
  return (
    <ol aria-hidden className="mt-0.5 flex w-full flex-col gap-2.5">
      {SKELETON_WIDTHS.map((width) => (
        <li key={width} className="flex gap-2">
          <Skeleton className="size-5 shrink-0 rounded-full bg-muted-strong" />
          <span className="flex flex-1 flex-col gap-1.5 pt-1">
            <Skeleton className={`h-2.5 ${width} bg-muted-strong`} />
            <Skeleton className="h-2 w-18 bg-muted-strong" />
          </span>
        </li>
      ))}
    </ol>
  );
}

function omittedNote(omitted: number) {
  return omitted === 1
    ? "Mais 1 mudança antiga não foi guardada."
    : `Mais ${omitted} mudanças antigas não foram guardadas.`;
}

function keyedChanges(changes: GroupChanges["changes"]) {
  const seen = new Map<string, number>();
  return changes.map((change) => {
    const base = `${change.type}-${change.at}`;
    const repeat = seen.get(base) ?? 0;
    seen.set(base, repeat + 1);
    return { key: `${base}-${repeat}`, change };
  });
}

function ChangesList({
  changes: { changes, omitted },
  today,
}: {
  changes: GroupChanges;
  today: string | null;
}) {
  return (
    <>
      <ol
        aria-label="Mudanças, da mais nova para a mais antiga"
        className="mt-0.5 flex w-full flex-col gap-2.5"
      >
        {keyedChanges(changes).map(({ key, change }) => {
          const {
            icon: Icon,
            tone,
            text,
          } = describeGroupedEvent(change, today);
          return (
            <li key={key} className="flex min-w-0 gap-2">
              <span
                aria-hidden
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full [&>svg]:size-3",
                  tone === "success"
                    ? "bg-success-bg text-success-fg"
                    : "bg-muted text-fg-muted",
                )}
              >
                <Icon />
              </span>
              <span className="flex min-w-0 flex-1 flex-col pt-px">
                <span className="text-[13px]/[18px] text-pretty wrap-anywhere text-fg-secondary [&_strong]:font-medium [&_strong]:text-foreground">
                  {text}
                </span>
                <span className="text-xs/4 text-muted-foreground">
                  {formatCommentDate(new Date(change.at), today)}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {omitted > 0 && (
        <p className="mt-0.5 ml-7 text-xs/4 text-muted-foreground">
          {omittedNote(omitted)}
        </p>
      )}
    </>
  );
}

type ChangesState = GroupChangesResult | { status: "loading" };

type NotificationGroupChangesProps = {
  notificationId: string;
  shown: number;
  today: string | null;
  loader: GroupChangesLoader;
};

export function NotificationGroupChanges({
  notificationId,
  shown,
  today,
  loader,
}: NotificationGroupChangesProps) {
  const regionId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [state, setState] = useState<ChangesState | null>(null);

  async function load() {
    setState({ status: "loading" });
    setState(await loader.loadChanges(notificationId));
  }

  function handleRetry() {
    toggleRef.current?.focus();
    void load();
  }

  function handleToggle() {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    setIsOpen(true);
    const cached = loader.cachedChanges(notificationId);
    if (cached !== null) {
      setState({ status: "ready", changes: cached });
      return;
    }
    if (state?.status !== "loading") {
      void load();
    }
  }

  const isLoading = state?.status === "loading";
  const isSpinning = isOpen && isLoading;
  const ToggleIcon = isSpinning ? Loader2 : isOpen ? ChevronUp : ChevronDown;

  return (
    <div className="flex flex-col items-start gap-1 pr-2.5 pb-2 pl-[50px]">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? regionId : undefined}
        onClick={handleToggle}
        className={cn(BUTTON_CLASSES, "min-w-43")}
      >
        <ToggleIcon
          aria-hidden
          className={cn(
            isSpinning && "animate-spin motion-reduce:animate-none",
          )}
        />
        {isOpen ? "Ocultar as mudanças" : `Ver as ${shown} mudanças`}
      </button>
      {isOpen && (
        <div
          id={regionId}
          aria-busy={isLoading}
          className="flex w-full flex-col items-start gap-1"
        >
          {isLoading && (
            <>
              <span className="sr-only">Carregando as mudanças…</span>
              <ChangesSkeleton />
            </>
          )}
          {state?.status === "ready" && (
            <ChangesList changes={state.changes} today={today} />
          )}
          {state?.status === "failed" && (
            <>
              <p
                role="alert"
                className="flex w-full items-start gap-2 text-[13px]/[18px] text-danger-text"
              >
                <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                Não foi possível carregar as mudanças.
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className={BUTTON_CLASSES}
              >
                Tentar de novo
              </button>
            </>
          )}
          {state?.status === "gone" && (
            <output className="flex w-full items-start gap-2 text-[13px]/[18px] text-fg-muted">
              <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              Este aviso não está mais disponível.
            </output>
          )}
        </div>
      )}
    </div>
  );
}
