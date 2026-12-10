import type { NextRequest } from "next/server";
import {
  boardSearchQuerySchema,
  serverSearchWords,
} from "@/features/boards/lib/board-search";
import { BOARD_GONE } from "@/features/boards/server/access";
import { searchBoardCardIds } from "@/features/boards/server/search-queries";
import { loadActorFor } from "@/features/workspaces/server/access";
import type { ActionError, ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/server/session";

const NO_STORE = { "Cache-Control": "private, no-store" };

const SIGNED_OUT: ActionError = {
  status: "error",
  message: "Sua sessão terminou. Entre de novo para buscar no quadro.",
};

const INVALID_QUERY: ActionError = {
  status: "error",
  message: "Digite de 2 a 100 caracteres para buscar.",
};

function reply(body: ActionResult<{ cardIds: string[] }>, status: number) {
  return Response.json(body, { status, headers: NO_STORE });
}

export async function GET(
  request: NextRequest,
  {
    params,
  }: RouteContext<"/api/workspaces/[workspaceId]/boards/[boardId]/search">,
) {
  const user = await getCurrentUser();
  if (user === null) {
    return reply(SIGNED_OUT, 401);
  }

  const { workspaceId, boardId } = await params;
  const actor = await loadActorFor(user, workspaceId, "manageCards");
  if (!actor) {
    return reply(BOARD_GONE, 404);
  }

  const query = boardSearchQuerySchema.safeParse(
    request.nextUrl.searchParams.get("q"),
  );
  if (!query.success) {
    return reply(INVALID_QUERY, 400);
  }

  const cardIds = await searchBoardCardIds(
    actor.workspaceId,
    boardId,
    serverSearchWords(query.data),
  );
  return cardIds
    ? reply({ status: "success", data: { cardIds } }, 200)
    : reply(BOARD_GONE, 404);
}
