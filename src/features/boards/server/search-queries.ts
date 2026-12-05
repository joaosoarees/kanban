import "server-only";
import * as z from "zod";
import { Prisma } from "@/generated/prisma/client";
import { escapeLikePattern } from "@/features/boards/lib/board-search";
import { db } from "@/server/db";

function wordMatches(word: string) {
  return Prisma.sql`
    unaccent(lower(card.title || ' ' || coalesce(card.description, '')))
      LIKE '%' || unaccent(lower(${escapeLikePattern(word)})) || '%' ESCAPE '\\'
  `;
}

export async function searchBoardCardIds(
  workspaceId: string,
  boardId: string,
  words: readonly string[],
) {
  const id = z.uuid().safeParse(boardId);
  if (!id.success) {
    return null;
  }

  const board = await db.board.findUnique({
    where: { id: id.data, workspaceId },
    select: { id: true },
  });
  if (!board) {
    return null;
  }
  if (words.length === 0) {
    return [];
  }

  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT card.id
    FROM cards card
    JOIN columns board_column ON board_column.id = card."columnId"
    WHERE board_column."boardId" = ${board.id}::uuid
      AND ${Prisma.join(
        words.map((word) => wordMatches(word)),
        " AND ",
      )}
  `;
  return rows.map((row) => row.id);
}
