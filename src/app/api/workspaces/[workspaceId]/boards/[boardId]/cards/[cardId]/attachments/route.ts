import type { CardAttachment } from "@/features/boards/lib/card-attachment";
import { CARD_GONE, parseCardRef } from "@/features/boards/server/access";
import { getCardAttachments } from "@/features/boards/server/attachment-queries";
import { loadActorFor } from "@/features/workspaces/server/access";
import type { ActionError, ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/server/session";

const NO_STORE = { "Cache-Control": "private, no-store" };

const SIGNED_OUT: ActionError = {
  status: "error",
  message: "Sua sessão terminou. Entre de novo para ver os anexos.",
};

function reply(body: ActionResult<CardAttachment[]>, status: number) {
  return Response.json(body, { status, headers: NO_STORE });
}

export async function GET(
  _request: Request,
  {
    params,
  }: RouteContext<"/api/workspaces/[workspaceId]/boards/[boardId]/cards/[cardId]/attachments">,
) {
  const user = await getCurrentUser();
  if (user === null) {
    return reply(SIGNED_OUT, 401);
  }

  const { workspaceId, boardId, cardId } = await params;
  const actor = await loadActorFor(user, workspaceId, "manageCards");
  const ref = parseCardRef(boardId, cardId);
  if (!actor || !ref) {
    return reply(CARD_GONE, 404);
  }

  const attachments = await getCardAttachments(actor, ref);
  return attachments
    ? reply({ status: "success", data: attachments }, 200)
    : reply(CARD_GONE, 404);
}
