"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as z from "zod";
import { useToday } from "@/features/boards/hooks/use-today";

const POLL_INTERVAL_MS = 60_000;
const MIN_REFRESH_GAP_MS = 5_000;
const MAX_MARK_WAIT_MS = 5_000;

const countResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("success"),
    data: z.object({ unreadCount: z.number().int().nonnegative() }),
  }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

async function fetchUnreadCount(
  today: string,
): Promise<number | "signed-out" | null> {
  try {
    const response = await fetch(
      `/api/notifications/unread-count?${new URLSearchParams({ today }).toString()}`,
      { cache: "no-store", redirect: "error" },
    );
    if (response.status === 401) {
      return "signed-out";
    }
    if (!response.ok) {
      return null;
    }
    const result = countResponseSchema.parse(await response.json());
    return result.status === "success" ? result.data.unreadCount : null;
  } catch (caught) {
    console.error(caught);
    return null;
  }
}

export type NotificationsContextValue = {
  unreadCount: number | null;
  today: string | null;
  refreshCount: () => Promise<void>;
  trackMark: <T>(mark: () => Promise<T>) => Promise<T>;
  marksSettled: () => Promise<void>;
  adjustUnreadCount: (update: (count: number) => number) => void;
  signOut: () => void;
};

export const NotificationsContext =
  createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const today = useToday();
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const requestRef = useRef(0);
  const lastRefreshRef = useRef(0);
  const signedOutRef = useRef(false);
  const pendingMarksRef = useRef(new Set<Promise<unknown>>());

  const signOut = useCallback(() => {
    if (signedOutRef.current) {
      return;
    }
    signedOutRef.current = true;
    router.refresh();
  }, [router]);

  const refreshCount = useCallback(async () => {
    if (
      today === null ||
      signedOutRef.current ||
      pendingMarksRef.current.size > 0
    ) {
      return;
    }
    requestRef.current += 1;
    const request = requestRef.current;
    lastRefreshRef.current = Date.now();
    async function load(day: string) {
      const result = await fetchUnreadCount(day);
      if (request !== requestRef.current) {
        return;
      }
      if (result === "signed-out") {
        signOut();
        return;
      }
      if (result !== null) {
        setUnreadCount(result);
      }
    }
    await load(today);
  }, [today, signOut]);

  const trackMark = useCallback(
    async <T,>(mark: () => Promise<T>): Promise<T> => {
      requestRef.current += 1;
      const pending = pendingMarksRef.current;
      const tracked = mark().finally(() => {
        pending.delete(tracked);
      });
      pending.add(tracked);
      return tracked;
    },
    [],
  );

  const marksSettled = useCallback(async () => {
    if (pendingMarksRef.current.size === 0) {
      return;
    }
    let timer = 0;
    const giveUp = new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, MAX_MARK_WAIT_MS);
    });
    await Promise.race([Promise.allSettled(pendingMarksRef.current), giveUp]);
    window.clearTimeout(timer);
  }, []);

  const adjustUnreadCount = useCallback((update: (count: number) => number) => {
    requestRef.current += 1;
    setUnreadCount((count) =>
      count === null ? count : Math.max(0, update(count)),
    );
  }, []);

  useEffect(() => {
    signedOutRef.current = false;
    const isVisible = () => document.visibilityState === "visible";
    if (isVisible()) {
      void refreshCount();
    }
    const interval = window.setInterval(() => {
      if (isVisible()) {
        void refreshCount();
      }
    }, POLL_INTERVAL_MS);
    const refreshOnReturn = () => {
      if (
        isVisible() &&
        Date.now() - lastRefreshRef.current >= MIN_REFRESH_GAP_MS
      ) {
        void refreshCount();
      }
    };
    document.addEventListener("visibilitychange", refreshOnReturn);
    window.addEventListener("focus", refreshOnReturn);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshOnReturn);
      window.removeEventListener("focus", refreshOnReturn);
    };
  }, [refreshCount]);

  const value = useMemo(
    () => ({
      unreadCount,
      today,
      refreshCount,
      trackMark,
      marksSettled,
      adjustUnreadCount,
      signOut,
    }),
    [
      unreadCount,
      today,
      refreshCount,
      trackMark,
      marksSettled,
      adjustUnreadCount,
      signOut,
    ],
  );

  return <NotificationsContext value={value}>{children}</NotificationsContext>;
}
