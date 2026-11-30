"use client";

import { useEffect, useRef } from "react";

type PendingFocus = { rowCount: number; next: HTMLElement | null };

function firstEnabledButton(row: Element | null | undefined) {
  return row?.querySelector<HTMLButtonElement>("button:enabled") ?? null;
}

export function useFocusAfterRemove(rowCount: number) {
  const listRef = useRef<HTMLUListElement>(null);
  const fallbackRef = useRef<HTMLButtonElement>(null);
  const pending = useRef<PendingFocus | null>(null);

  useEffect(() => {
    const target = pending.current;
    if (target === null || rowCount >= target.rowCount) {
      return;
    }
    pending.current = null;
    const next =
      target.next?.isConnected === true ? target.next : fallbackRef.current;
    next?.focus();
  }, [rowCount]);

  return {
    listRef,
    fallbackRef,
    keepFocusFrom: (position: number) => {
      const removed = listRef.current?.children.item(position);
      pending.current = {
        rowCount,
        next:
          firstEnabledButton(removed?.nextElementSibling) ??
          firstEnabledButton(removed?.previousElementSibling),
      };
    },
    forget: () => {
      pending.current = null;
    },
  };
}
