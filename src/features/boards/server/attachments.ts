import "server-only";
import { after } from "next/server";
import * as z from "zod";
import type { ActionResult } from "@/lib/action-result";
import { revalidateWorkspace } from "@/features/workspaces/server/access";
import { db } from "@/server/db";
import { deleteObject, deletePrefix } from "@/server/storage";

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
  const { count } = await db.attachment.deleteMany({
    where: { id, status: "PENDING" },
  });
  if (count > 0) {
    await removeObject(key);
  }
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

export function workspaceAttachmentPrefix(workspaceId: string) {
  return `attachments/${workspaceId.toLowerCase()}/`;
}

export function cardAttachmentPrefix(workspaceId: string, cardId: string) {
  return `${workspaceAttachmentPrefix(workspaceId)}${cardId.toLowerCase()}/`;
}

export function purgeAttachmentsAfterResponse(prefixes: string[]) {
  if (prefixes.length === 0) {
    return;
  }
  after(async () => {
    await Promise.all(
      prefixes.map(async (prefix) => {
        try {
          await deletePrefix(prefix);
        } catch (error) {
          console.error(
            JSON.stringify({
              event: "attachment-prefix-not-deleted",
              prefix,
              error: error instanceof Error ? error.name : "UnknownError",
            }),
          );
        }
      }),
    );
  });
}
