import "server-only";
import { escapeLikePattern } from "@/features/boards/lib/board-search";
import {
  CARD_SEARCH_PAGE_SIZE,
  type CardSearchPage,
} from "@/features/search/lib/card-search";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

type CardSearchRow = {
  id: string;
  title: string;
  completed: boolean;
  columnName: string;
  boardId: string;
  boardName: string;
  workspaceName: string;
  workspaceSlug: string;
};

function wordMatches(word: string) {
  return Prisma.sql`
    card."searchText" LIKE '%' || unaccent(lower(${escapeLikePattern(word)})) || '%' ESCAPE '\\'
  `;
}

function olderThan(cursor: string | undefined) {
  return cursor === undefined
    ? Prisma.empty
    : Prisma.sql`AND card.id < ${cursor}::uuid`;
}

export async function searchCards(
  userId: string,
  words: readonly string[],
  cursor?: string,
): Promise<CardSearchPage> {
  if (words.length === 0) {
    return { cards: [], nextCursor: null };
  }

  const rows = await db.$queryRaw<CardSearchRow[]>`
    SELECT
      card.id,
      card.title,
      card."completedAt" IS NOT NULL AS completed,
      board_column.name AS "columnName",
      board.id AS "boardId",
      board.name AS "boardName",
      workspace.name AS "workspaceName",
      workspace.slug AS "workspaceSlug"
    FROM cards card
    JOIN columns board_column ON board_column.id = card."columnId"
    JOIN boards board ON board.id = board_column."boardId"
    JOIN workspaces workspace ON workspace.id = board."workspaceId"
    JOIN memberships membership
      ON membership."workspaceId" = workspace.id
      AND membership."userId" = ${userId}::uuid
    WHERE ${Prisma.join(
      words.map((word) => wordMatches(word)),
      " AND ",
    )}
    ${olderThan(cursor)}
    ORDER BY card.id DESC
    LIMIT ${CARD_SEARCH_PAGE_SIZE + 1}
  `;

  const page = rows.slice(0, CARD_SEARCH_PAGE_SIZE);
  const last = page.at(-1);
  return {
    cards: page.map((row) => ({
      id: row.id,
      title: row.title,
      completed: row.completed,
      column: { name: row.columnName },
      board: { id: row.boardId, name: row.boardName },
      workspace: { name: row.workspaceName, slug: row.workspaceSlug },
    })),
    nextCursor: rows.length > CARD_SEARCH_PAGE_SIZE && last ? last.id : null,
  };
}
