import type { NextRequest } from "next/server";
import { serverSearchWords } from "@/features/boards/lib/board-search";
import {
  cardSearchPageSchema,
  type CardSearchPage,
} from "@/features/search/lib/card-search";
import { searchCards } from "@/features/search/server/queries";
import {
  INVALID,
  type ActionError,
  type ActionResult,
} from "@/lib/action-result";
import { getCurrentUser } from "@/server/session";

const NO_STORE = { "Cache-Control": "private, no-store" };

const SIGNED_OUT: ActionError = {
  status: "error",
  message: "Sua sessão terminou. Entre de novo para buscar nos quadros.",
};

const INVALID_QUERY: ActionError = {
  status: "error",
  message: "Digite de 2 a 100 caracteres para buscar.",
};

function reply(body: ActionResult<CardSearchPage>, status: number) {
  return Response.json(body, { status, headers: NO_STORE });
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (user === null) {
    return reply(SIGNED_OUT, 401);
  }

  const { searchParams } = request.nextUrl;
  const page = cardSearchPageSchema.safeParse({
    q: searchParams.get("q"),
    cursor: searchParams.get("cursor") ?? undefined,
  });
  if (!page.success) {
    const badQuery = page.error.issues.some((issue) => issue.path[0] === "q");
    return reply(badQuery ? INVALID_QUERY : INVALID, 400);
  }

  const result = await searchCards(
    user.id,
    serverSearchWords(page.data.q),
    page.data.cursor,
  );
  return reply({ status: "success", data: result }, 200);
}
