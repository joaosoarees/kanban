import * as z from "zod";

export const BOARD_SEARCH_MAX_LENGTH = 100;
export const BOARD_SEARCH_SERVER_MIN_LENGTH = 2;

export function normalizeSearchText(text: string) {
  return text
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .normalize("NFC");
}

export function boardSearchWords(text: string) {
  const words = normalizeSearchText(text).split(/\s+/u);
  return [...new Set(words.filter((word) => word !== ""))];
}

export const boardSearchQuerySchema = z
  .string()
  .trim()
  .min(BOARD_SEARCH_SERVER_MIN_LENGTH)
  .max(BOARD_SEARCH_MAX_LENGTH)
  .refine((text) => !text.includes("\u0000"))
  .refine((text) => boardSearchWords(text).length > 0);

export function serverSearchWords(text: string) {
  return [...new Set(text.split(/\s+/u).filter((word) => word !== ""))];
}
