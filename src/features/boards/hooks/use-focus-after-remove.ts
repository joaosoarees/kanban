"use client";

import { useEffect, useRef } from "react";

type PendingFocus = { key: string; next: HTMLElement | null };

function firstEnabledButton(row: Element | null | undefined) {
  return row?.querySelector<HTMLButtonElement>("button:enabled") ?? null;
}

function isFocusLost() {
  const active = document.activeElement;
  return (
    active === null ||
    active === document.body ||
    active.getAttribute("role") === "dialog"
  );
}

export function useFocusAfterRemove(
  items: readonly { id: string }[],
  uploads: readonly { localId: string }[],
) {
  const listRef = useRef<HTMLUListElement>(null);
  const fallbackRef = useRef<HTMLButtonElement>(null);
  const pending = useRef<PendingFocus | null>(null);

  useEffect(() => {
    const target = pending.current;
    if (
      target === null ||
      items.some(({ id }) => id === target.key) ||
      uploads.some(({ localId }) => localId === target.key)
    ) {
      return;
    }
    pending.current = null;
    if (!isFocusLost()) {
      return;
    }
    const next =
      target.next?.isConnected === true ? target.next : fallbackRef.current;
    next?.focus();
  }, [items, uploads]);

  return {
    listRef,
    fallbackRef,
    keepFocusFrom: (position: number, key: string) => {
      const removed = listRef.current?.children.item(position);
      pending.current = {
        key,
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
