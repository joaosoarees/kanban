"use client";

import { Bell } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "cn";
import { ICON_BUTTON } from "@/components/sidebar/sidebar-links";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NotificationPanel } from "@/features/notifications/components/notification-panel";
import { useNotificationList } from "@/features/notifications/hooks/use-notification-list";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import { NOTIFICATION_SETTINGS_OPEN_EVENT } from "@/features/notifications/lib/notification-topics";

const MAX_BADGE = 9;
const SCREEN_GUTTER = 16;

type PopupPlacement = {
  side: string;
  align: string;
  positioner: { width: number };
};

function offsetInsideGutter(
  trigger: HTMLElement | null,
  { side, align, positioner }: PopupPlacement,
) {
  if (trigger === null || side !== "bottom" || align !== "end") {
    return 0;
  }
  const { right } = trigger.getBoundingClientRect();
  const screenWidth = document.documentElement.clientWidth;
  const keepsRightGutter = right - screenWidth + SCREEN_GUTTER;
  const keepsLeftGutter = right - positioner.width - SCREEN_GUTTER;
  return Math.min(Math.max(0, keepsRightGutter), keepsLeftGutter);
}

function bellLabel(unreadCount: number | null) {
  if (unreadCount === null || unreadCount === 0) {
    return "Notificações";
  }
  return unreadCount === 1
    ? "Notificações, 1 não lida"
    : `Notificações, ${unreadCount} não lidas`;
}

type NotificationBellProps = {
  size?: "default" | "touch";
  side?: "bottom" | "right";
  align?: "start" | "end";
};

export function NotificationBell({
  size = "default",
  side = "bottom",
  align = "end",
}: NotificationBellProps) {
  const { unreadCount, today } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const opensSettingsRef = useRef(false);
  const list = useNotificationList(isOpen);
  const isEmptyState =
    list.status !== "ready" || list.notifications.length === 0;

  function handleOpenItem(notificationId: string) {
    setIsOpen(false);
    void list.markRead(notificationId);
  }

  function handleOpenSettings() {
    opensSettingsRef.current = true;
    setIsOpen(false);
    window.dispatchEvent(new Event(NOTIFICATION_SETTINGS_OPEN_EVENT));
  }

  function returnsFocusToBell() {
    const returnsFocus = !opensSettingsRef.current;
    opensSettingsRef.current = false;
    return returnsFocus;
  }

  const label = bellLabel(unreadCount);
  const triggerClassName = cn(
    ICON_BUTTON,
    "relative",
    size === "touch" && "size-11 [&>svg]:size-5",
  );
  const icon = (
    <>
      <Bell aria-hidden />
      {unreadCount !== null && unreadCount > 0 && (
        <span
          aria-hidden
          className={cn(
            "absolute min-w-[18px] rounded-full bg-brand px-[5px] text-center text-xs/[18px] font-semibold text-on-color ring-2 ring-card",
            size === "touch" ? "top-1 right-1" : "top-0 right-0",
          )}
        >
          {unreadCount > MAX_BADGE ? `${MAX_BADGE}+` : unreadCount}
        </span>
      )}
    </>
  );

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      {side === "right" ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                ref={triggerRef}
                aria-label={label}
                className={triggerClassName}
              />
            }
          >
            {icon}
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Notificações
          </TooltipContent>
        </Tooltip>
      ) : (
        <PopoverTrigger
          ref={triggerRef}
          aria-label={label}
          className={triggerClassName}
        >
          {icon}
        </PopoverTrigger>
      )}
      <PopoverContent
        side={side}
        align={align}
        alignOffset={(placement) =>
          offsetInsideGutter(triggerRef.current, placement)
        }
        sideOffset={side === "right" ? 8 : 6}
        finalFocus={returnsFocusToBell}
        className={cn(
          "max-h-[min(608px,70dvh,var(--available-height))] w-[min(400px,calc(100vw-32px))] gap-0 overflow-hidden p-0",
          isEmptyState && "min-h-[min(360px,var(--available-height))]",
        )}
      >
        <NotificationPanel
          list={list}
          today={today}
          onOpenItem={handleOpenItem}
          onOpenSettings={handleOpenSettings}
        />
      </PopoverContent>
    </Popover>
  );
}
