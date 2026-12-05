"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import * as z from "zod";
import {
  BOARD_SEARCH_SERVER_MIN_LENGTH,
  boardSearchWords,
} from "@/features/boards/lib/board-search";

const SEARCH_DELAY_MS = 300;

const NO_CARD_IDS: readonly string[] = [];

const searchResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("success"),
    data: z.object({ cardIds: z.array(z.string()) }),
  }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

type SearchAnswer = {
  query: string;
  attempt: number;
  cardIds: readonly string[] | null;
};

export type DescriptionSearchStatus = "off" | "searching" | "failed" | "done";

export function descriptionQueryOf(text: string) {
  const query = text.trim();
  return query.length >= BOARD_SEARCH_SERVER_MIN_LENGTH &&
    boardSearchWords(query).length > 0
    ? query
    : null;
}

async function fetchFoundCardIds(
  url: string,
  signal: AbortSignal,
): Promise<string[] | "gone" | null> {
  try {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (response.status === 401 || response.status === 404) {
      return "gone";
    }
    if (!response.ok) {
      return null;
    }
    const result = searchResponseSchema.parse(await response.json());
    return result.status === "success" ? result.data.cardIds : null;
  } catch (caught) {
    if (!signal.aborted) {
      console.error(caught);
    }
    return null;
  }
}

export function useDescriptionSearch(
  workspaceId: string,
  boardId: string,
  text: string,
) {
  const router = useRouter();
  const query = descriptionQueryOf(text);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<SearchAnswer | null>(null);
  const [answeredQuery, setAnsweredQuery] = useState(query);
  if (answeredQuery !== query) {
    setAnsweredQuery(query);
    setAnswer(null);
  }
  const url = `/api/workspaces/${workspaceId}/boards/${boardId}/search`;

  useEffect(() => {
    const controller = new AbortController();
    const search = async (searched: string) => {
      const cardIds = await fetchFoundCardIds(
        `${url}?${new URLSearchParams({ q: searched }).toString()}`,
        controller.signal,
      );
      if (controller.signal.aborted) {
        return;
      }
      if (cardIds === "gone") {
        router.refresh();
        return;
      }
      setAnswer({ query: searched, attempt, cardIds });
    };
    const timer =
      query === null
        ? undefined
        : setTimeout(() => void search(query), SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, query, attempt, router]);

  const current =
    query !== null && answer?.query === query && answer.attempt === attempt
      ? answer
      : null;

  let status: DescriptionSearchStatus = "done";
  if (query === null) {
    status = "off";
  } else if (current === null) {
    status = "searching";
  } else if (current.cardIds === null) {
    status = "failed";
  }

  const retry = useCallback(() => {
    setAttempt((count) => count + 1);
  }, []);

  return { status, foundIds: current?.cardIds ?? NO_CARD_IDS, retry };
}
