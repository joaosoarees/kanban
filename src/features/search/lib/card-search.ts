import * as z from "zod";
import { boardSearchQuerySchema } from "@/features/boards/lib/board-search";

export const CARD_SEARCH_PAGE_SIZE = 20;

export const SEARCH_PATH = "/search";

export function searchHref(text: string) {
  return `${SEARCH_PATH}?${new URLSearchParams({ q: text }).toString()}`;
}

export const cardSearchPageSchema = z.object({
  q: boardSearchQuerySchema,
  cursor: z.uuid().optional(),
});

export type CardSearchResult = {
  id: string;
  title: string;
  completed: boolean;
  column: { name: string };
  board: { id: string; name: string };
  workspace: { name: string; slug: string };
};

export type CardSearchPage = {
  cards: CardSearchResult[];
  nextCursor: string | null;
};
