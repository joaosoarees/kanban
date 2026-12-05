"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useBoardMeta } from "@/features/boards/components/board/board-meta";
import { useToday } from "@/features/boards/hooks/use-today";
import type {
  BoardCard,
  BoardColumn,
} from "@/features/boards/hooks/use-board-columns";
import {
  addFoundCards,
  filterKey,
  isCardVisible,
  isFilterActive,
  parseBoardFilter,
  revealCard,
  takeFilterSnapshot,
  writeBoardFilter,
  type BoardFilter,
} from "@/features/boards/lib/board-filter";

export function useBoardFilter() {
  const params = useSearchParams();
  const { labels, members } = useBoardMeta();
  return parseBoardFilter(
    params,
    labels.map(({ id }) => id),
    members.map(({ id }) => id),
  );
}

export function replaceBoardFilter(filter: BoardFilter) {
  const url = new URL(window.location.href);
  writeBoardFilter(url.searchParams, filter);
  window.history.replaceState(null, "", url);
}

export function useVisibleCards(
  columns: BoardColumn[],
  filter: BoardFilter,
  words: readonly string[],
  foundIds: readonly string[],
) {
  const today = useToday();
  const cards = columns.flatMap((column) => column.cards);
  const [snapshot, setSnapshot] = useState(() =>
    takeFilterSnapshot(cards, filter, today, words, foundIds),
  );
  const [addedIds, setAddedIds] = useState(foundIds);
  let current = snapshot;
  if (snapshot.key !== filterKey(filter, today, words)) {
    current = takeFilterSnapshot(cards, filter, today, words, foundIds);
    setSnapshot(current);
    setAddedIds(foundIds);
  } else if (addedIds !== foundIds) {
    current = addFoundCards(snapshot, cards, filter, today, foundIds);
    setSnapshot(current);
    setAddedIds(foundIds);
  }

  const reveal = (cardId: string) => {
    setSnapshot((latest) => revealCard(latest, cardId));
  };
  const cardsOf =
    isFilterActive(filter) || words.length > 0
      ? (column: BoardColumn): BoardCard[] =>
          column.cards.filter((card) =>
            isCardVisible(card, filter, current, today, words),
          )
      : null;
  return { cardsOf, reveal };
}
