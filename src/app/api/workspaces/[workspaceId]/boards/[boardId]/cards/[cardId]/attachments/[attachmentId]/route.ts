import type { NextRequest } from "next/server";
import * as z from "zod";
import { parseCardRef } from "@/features/boards/server/access";
import { getAttachmentDownloadUrl } from "@/features/boards/server/attachment-queries";
import { loadActorFor } from "@/features/workspaces/server/access";
import { getCurrentUser } from "@/server/session";

const NO_STORE = { "Cache-Control": "private, no-store" };

function plain(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
  });
}

export async function GET(
  request: NextRequest,
  {
    params,
  }: RouteContext<"/api/workspaces/[workspaceId]/boards/[boardId]/cards/[cardId]/attachments/[attachmentId]">,
) {
  const user = await getCurrentUser();
  if (user === null) {
    return plain(
      "Sua sessão terminou. Entre de novo para baixar o anexo.",
      401,
    );
  }

  const { workspaceId, boardId, cardId, attachmentId } = await params;
  const actor = await loadActorFor(user, workspaceId, "manageCards");
  const ref = parseCardRef(boardId, cardId);
  const id = z.uuid().safeParse(attachmentId);
  const url =
    actor && ref && id.success
      ? await getAttachmentDownloadUrl(
          actor.workspaceId,
          ref,
          id.data,
          request.nextUrl.searchParams.get("disposition") === "inline"
            ? "inline"
            : "attachment",
        )
      : null;
  if (url === null) {
    return plain("Esse anexo não existe mais.", 404);
  }

  return new Response(null, {
    status: 302,
    headers: { ...NO_STORE, Location: url },
  });
}
