"use client";

import { useEffect, useRef } from "react";

type PendingFocus = { key: string; next: HTMLElement | null };

function firstEnabledButton(row: Element | null | undefined) {
  return row?.querySelector<HTMLButtonElement>("button:enabled") ?? null;
}

function canFocus(element: HTMLElement | null): element is HTMLElement {
  return element?.isConnected === true && !element.matches(":disabled");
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
  const headingRef = useRef<HTMLHeadingElement>(null);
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
    [target.next, fallbackRef.current, headingRef.current]
      .find((element) => canFocus(element))
      ?.focus();
  }, [items, uploads]);

  return {
    listRef,
    fallbackRef,
    headingRef,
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
