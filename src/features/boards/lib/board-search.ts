import * as z from "zod";

export const BOARD_SEARCH_MAX_LENGTH = 100;
export const BOARD_SEARCH_SERVER_MIN_LENGTH = 2;

export const boardSearchQuerySchema = z
  .string()
  .trim()
  .min(BOARD_SEARCH_SERVER_MIN_LENGTH)
  .max(BOARD_SEARCH_MAX_LENGTH);

export function normalizeSearchText(text: string) {
  return text.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();
}

export function boardSearchWords(text: string) {
  const words = normalizeSearchText(text).split(/\s+/u);
  return [...new Set(words.filter((word) => word !== ""))];
}

export function escapeLikePattern(word: string) {
  return word.replaceAll(/[\\%_]/gu, (match) => `\\${match}`);
}
