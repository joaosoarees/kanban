"use server";

import {
  ATTACHMENT_GONE,
  CARD_GONE,
  lockCard,
  parseCardRef,
} from "@/features/boards/server/access";
import { recordActivity } from "@/features/boards/server/activity";
import {
  attachmentCardScope,
  finishAttachmentAction,
  parseAttachmentId,
  removeObject,
} from "@/features/boards/server/attachments";
import {
  loadActorAllowedTo,
  recheckActor,
  revalidateWorkspace,
} from "@/features/workspaces/server/access";
import { FORBIDDEN, type ActionResult } from "@/lib/action-result";
import { transact } from "@/server/transaction";

const SUCCESS = { status: "success", data: undefined } as const;

export async function deleteAttachmentAction(
  workspaceId: unknown,
  boardId: unknown,
  cardId: unknown,
  attachmentId: unknown,
): Promise<ActionResult> {
  const actor = await loadActorAllowedTo(workspaceId, "manageCards");
  if (!actor) {
    return FORBIDDEN;
  }

  const ref = parseCardRef(boardId, cardId);
  const id = parseAttachmentId(attachmentId);
  if (!ref || id === null) {
    return ATTACHMENT_GONE;
  }

  const result = await transact(async (tx): Promise<ActionResult<string>> => {
    const attachment = await tx.attachment.findFirst({
      where: {
        id,
        status: "UPLOADED",
        card: attachmentCardScope(ref, actor.workspaceId),
      },
      select: { key: true, originalName: true, uploaderId: true },
    });
    if (!attachment) {
      return ATTACHMENT_GONE;
    }

    const denied = await recheckActor(
      tx,
      actor,
      attachment.uploaderId === actor.userId
        ? "manageCards"
        : "deleteAnyAttachment",
    );
    if (denied) {
      return denied;
    }
    if (!(await lockCard(tx, actor.workspaceId, ref))) {
      return CARD_GONE;
    }

    const { count } = await tx.attachment.deleteMany({
      where: { id, status: "UPLOADED" },
    });
    if (count === 0) {
      return ATTACHMENT_GONE;
    }
    await recordActivity(tx, actor.userId, ref.cardId, {
      type: "ATTACHMENT_REMOVED",
      name: attachment.originalName,
    });
    return { status: "success", data: attachment.key };
  });
  if (result.status === "error") {
    return finishAttachmentAction(actor.slug, result);
  }

  revalidateWorkspace(actor.slug);
  await removeObject(result.data);
  return SUCCESS;
}
