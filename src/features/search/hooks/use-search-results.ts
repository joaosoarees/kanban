"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import * as z from "zod";
import type { CardSearchPage } from "@/features/search/lib/card-search";

const resultSchema = z.object({
  id: z.string(),
  title: z.string(),
  completed: z.boolean(),
  column: z.object({ name: z.string() }),
  board: z.object({ id: z.string(), name: z.string() }),
  workspace: z.object({ name: z.string(), slug: z.string() }),
});

const pageResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("success"),
    data: z.object({
      cards: z.array(resultSchema),
      nextCursor: z.string().nullable(),
    }),
  }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

type MoreStatus = "idle" | "loading" | "failed";

async function fetchSearchPage(
  text: string,
  cursor: string,
): Promise<CardSearchPage | "signed-out" | null> {
  const query = new URLSearchParams({ q: text, cursor }).toString();
  try {
    const response = await fetch(`/api/search?${query}`, {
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

function appendPage(
  current: CardSearchPage,
  cursor: string,
  page: CardSearchPage,
): CardSearchPage {
  if (current.nextCursor !== cursor) {
    return current;
  }
  const known = new Set(current.cards.map(({ id }) => id));
  return {
    cards: [...current.cards, ...page.cards.filter(({ id }) => !known.has(id))],
    nextCursor: page.nextCursor,
  };
}

type MoreState = { status: MoreStatus; from: CardSearchPage };

export function useSearchResults(text: string, firstPage: CardSearchPage) {
  const router = useRouter();
  const [page, setPage] = useState(firstPage);
  const [moreState, setMoreState] = useState<MoreState>({
    status: "idle",
    from: firstPage,
  });
  const [shownFirstPage, setShownFirstPage] = useState(firstPage);

  if (shownFirstPage !== firstPage) {
    setShownFirstPage(firstPage);
    setPage(firstPage);
  }

  const more = moreState.from === firstPage ? moreState.status : "idle";

  return {
    cards: page.cards,
    hasMore: page.nextCursor !== null,
    more,
    loadMore: async () => {
      const cursor = page.nextCursor;
      if (cursor === null || more === "loading") {
        return;
      }
      const from = firstPage;
      setMoreState({ status: "loading", from });
      const next = await fetchSearchPage(text, cursor);
      if (next === "signed-out") {
        router.refresh();
      }
      if (next === null || next === "signed-out") {
        setMoreState({ status: "failed", from });
        return;
      }
      setPage((current) => appendPage(current, cursor, next));
      setMoreState({ status: "idle", from });
    },
  };
}

export type SearchResultsState = ReturnType<typeof useSearchResults>;
