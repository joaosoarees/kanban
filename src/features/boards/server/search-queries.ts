import "server-only";
import * as z from "zod";
import { Prisma } from "@/generated/prisma/client";
import { textContainsWord } from "@/features/boards/server/search-sql";
import { db } from "@/server/db";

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
    WITH board_card AS MATERIALIZED (
      SELECT
        card.id,
        card."searchText" AS text
      FROM cards card
      JOIN columns board_column ON board_column.id = card."columnId"
      WHERE board_column."boardId" = ${board.id}::uuid
    )
    SELECT board_card.id
    FROM board_card
    WHERE ${Prisma.join(
      words.map((word) => textContainsWord(Prisma.sql`board_card.text`, word)),
      " AND ",
    )}
  `;
  return rows.map((row) => row.id);
}
