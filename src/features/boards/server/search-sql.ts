import "server-only";
import { Prisma } from "@/generated/prisma/client";

export function textContainsWord(text: Prisma.Sql, word: string) {
  return Prisma.sql`
    ${text} LIKE '%' || replace(replace(replace(
      public.unaccent('public.unaccent', lower(${word}::text)),
      '!', '!!'), '%', '!%'), '_', '!_') || '%' ESCAPE '!'
  `;
}
