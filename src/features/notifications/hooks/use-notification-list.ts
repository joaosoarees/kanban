"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as z from "zod";
import {
  listedNotificationSchema,
  type NotificationPage,
} from "@/features/notifications/lib/notification";
import { isGroupableType } from "@/features/notifications/lib/notification-group";
import { useGroupChanges } from "@/features/notifications/hooks/use-group-changes";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/features/notifications/server/actions";
import { runAction } from "@/lib/run-action";

const EMPTY_PAGE: NotificationPage = { notifications: [], nextCursor: null };

const MARK_FAILED = "Não foi possível marcar. Tente de novo.";

const itemSchema = z.object({
  id: z.string(),
  entry: listedNotificationSchema,
  dueOn: z.string().nullable(),
  read: z.boolean(),
  createdAt: z.string(),
  card: z.object({ id: z.string(), title: z.string() }),
  board: z.object({ id: z.string(), name: z.string() }),
  workspace: z.object({ slug: z.string(), name: z.string() }),
});

const pageResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("success"),
    data: z.object({
      notifications: z.array(itemSchema),
      nextCursor: z.string().nullable(),
    }),
  }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

type ListStatus = "idle" | "loading" | "failed" | "ready";
type OlderStatus = "idle" | "loading" | "failed";

async function fetchNotificationPage(
  before: string | null,
): Promise<NotificationPage | "signed-out" | null> {
  const query =
    before === null ? "" : `?${new URLSearchParams({ before }).toString()}`;
  try {
    const response = await fetch(`/api/notifications${query}`, {
      cache: "no-store",
      redirect: "error",
    });
    if (response.status === 401) {
      return "signed-out";
    }
    if (!response.ok) {
      return null;
    }
    const result = pageResponseSchema.parse(await response.json());
    return result.status === "success" ? result.data : null;
  } catch (caught) {
    console.error(caught);
    return null;
  }
}

function appendOlder(
  current: NotificationPage,
  cursor: string,
  page: NotificationPage,
): NotificationPage {
  if (current.nextCursor !== cursor) {
    return current;
  }
  const known = new Set(current.notifications.map(({ id }) => id));
  return {
    notifications: [
      ...current.notifications,
      ...page.notifications.filter(({ id }) => !known.has(id)),
    ],
    nextCursor: page.nextCursor,
  };
}

function withRead(
  page: NotificationPage,
  shouldChange: (id: string) => boolean,
  read: boolean,
): NotificationPage {
  return {
    ...page,
    notifications: page.notifications.map((notification) =>
      shouldChange(notification.id) ? { ...notification, read } : notification,
    ),
  };
}

export function useNotificationList(isOpen: boolean) {
  const {
    unreadCount,
    refreshCount,
    trackMark,
    marksSettled,
    adjustUnreadCount,
    signOut,
  } = useNotifications();
  const [wasOpen, setWasOpen] = useState(isOpen);
  const [status, setStatus] = useState<ListStatus>(isOpen ? "loading" : "idle");
  const [list, setList] = useState(EMPTY_PAGE);
  const [older, setOlder] = useState<OlderStatus>("idle");
  const [markAllFailed, setMarkAllFailed] = useState(false);
  const openingRef = useRef(0);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setStatus("loading");
      setOlder("idle");
      setMarkAllFailed(false);
    }
  }

  const isLoading = status === "loading";

  useEffect(() => {
    if (isOpen) {
      openingRef.current += 1;
    }
  }, [isOpen]);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      await marksSettled();
      await refreshCount();
      const page = await fetchNotificationPage(null);
      if (ignore) {
        return;
      }
      if (page === "signed-out") {
        signOut();
      }
      if (page === null || page === "signed-out") {
        setStatus("failed");
        return;
      }
      setList(page);
      setStatus("ready");
    };
    if (isLoading) {
      void load();
    }
    return () => {
      ignore = true;
    };
  }, [isLoading, marksSettled, refreshCount, signOut]);

  const reloadFirstPage = useCallback(async () => {
    const opening = openingRef.current;
    await marksSettled();
    await refreshCount();
    const page = await fetchNotificationPage(null);
    if (opening !== openingRef.current || page === null) {
      return;
    }
    if (page === "signed-out") {
      signOut();
      return;
    }
    setList(page);
  }, [marksSettled, refreshCount, signOut]);

  const { cachedChanges, loadChanges } = useGroupChanges({
    onGone: reloadFirstPage,
    onSignedOut: signOut,
  });

  const hasUnread =
    (unreadCount ?? 0) > 0 ||
    list.notifications.some((notification) => !notification.read);

  return {
    status,
    notifications: list.notifications,
    hasOlder: list.nextCursor !== null,
    older,
    hasUnread,
    markAllFailed,
    cachedChanges,
    loadChanges,
    retry: () => {
      setStatus("loading");
    },
    loadOlder: async () => {
      const cursor = list.nextCursor;
      if (cursor === null || older === "loading") {
        return;
      }
      setOlder("loading");
      const opening = openingRef.current;
      await marksSettled();
      const page = await fetchNotificationPage(cursor);
      if (opening !== openingRef.current) {
        return;
      }
      if (page === "signed-out") {
        signOut();
      }
      if (page === null || page === "signed-out") {
        setOlder("failed");
        return;
      }
      setList((current) => appendOlder(current, cursor, page));
      setOlder("idle");
    },
    markRead: async (notificationId: string) => {
      const target = list.notifications.find(
        (notification) => notification.id === notificationId,
      );
      if (target === undefined) {
        return;
      }
      const cardId = target.card.id;
      const openedIds = new Set(
        list.notifications
          .filter(
            (notification) =>
              !notification.read &&
              (notification.id === notificationId ||
                (notification.card.id === cardId &&
                  isGroupableType(notification.entry.type))),
          )
          .map(({ id }) => id),
      );
      if (openedIds.size === 0) {
        return;
      }
      setList((current) => withRead(current, (id) => openedIds.has(id), true));
      adjustUnreadCount((count) => count - openedIds.size);
      const result = await trackMark(async () =>
        runAction(
          async () => markNotificationReadAction(notificationId, cardId),
          MARK_FAILED,
        ),
      );
      if (result.status === "error" || result.data.marked !== openedIds.size) {
        void refreshCount();
      }
    },
    markAllRead: async () => {
      const unreadIds = new Set(
        list.notifications
          .filter((notification) => !notification.read)
          .map(({ id }) => id),
      );
      setMarkAllFailed(false);
      setList((current) => withRead(current, () => true, true));
      adjustUnreadCount(() => 0);
      const result = await trackMark(async () =>
        runAction(markAllNotificationsReadAction, MARK_FAILED),
      );
      if (result.status === "success") {
        return;
      }
      setList((current) => withRead(current, (id) => unreadIds.has(id), false));
      setMarkAllFailed(true);
      void refreshCount();
    },
  };
}

export type NotificationListState = ReturnType<typeof useNotificationList>;
