import "server-only";
import * as z from "zod";
import type { ActionResult } from "@/lib/action-result";
import { revalidateWorkspace } from "@/features/workspaces/server/access";
import { db } from "@/server/db";
import { deleteObject } from "@/server/storage";

export function parseAttachmentId(attachmentId: unknown) {
  const parsed = z.uuid().safeParse(attachmentId);
  return parsed.success ? parsed.data : null;
}

export function attachmentCardScope(
  ref: { boardId: string; cardId: string },
  workspaceId: string,
) {
  return {
    id: ref.cardId,
    column: { boardId: ref.boardId, board: { workspaceId } },
  };
}

export async function removeObject(key: string) {
  try {
    await deleteObject(key);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "attachment-object-not-deleted",
        key,
        error: error instanceof Error ? error.name : "UnknownError",
      }),
    );
  }
}

export async function discardPending(id: string, key: string) {
  await db.attachment.deleteMany({ where: { id, status: "PENDING" } });
  await removeObject(key);
}

export function finishAttachmentAction<T>(
  slug: string,
  result: ActionResult<T>,
) {
  if (result.status === "success" || result.gone === true) {
    revalidateWorkspace(slug);
  }
  return result;
}
