"use server";

import {
  ATTACHMENT_KEY_EXTENSIONS,
  ATTACHMENT_LIMIT_MESSAGE,
  attachmentTypeOfName,
  attachmentUploadSchema,
  MAX_ATTACHMENTS,
} from "@/features/boards/lib/attachment-files";
import type { CardAttachment } from "@/features/boards/lib/card-attachment";
import {
  ATTACHMENT_GONE,
  CARD_GONE,
  lockCard,
  parseCardRef,
} from "@/features/boards/server/access";
import { recordActivity } from "@/features/boards/server/activity";
import {
  ATTACHMENT_SELECT,
  toAttachmentWithThumbnail,
} from "@/features/boards/server/attachment-queries";
import {
  attachmentCardScope,
  cardAttachmentPrefix,
  discardPending,
  finishAttachmentAction,
  parseAttachmentId,
} from "@/features/boards/server/attachments";
import {
  loadActorAllowedTo,
  revalidateWorkspace,
} from "@/features/workspaces/server/access";
import {
  FORBIDDEN,
  INVALID,
  invalidFields,
  type ActionError,
  type ActionResult,
} from "@/lib/action-result";
import { db } from "@/server/db";
import { headObject, signUpload, type SignedUpload } from "@/server/storage";
import { transact } from "@/server/transaction";

const ATTACHMENT_LIMIT: ActionError = {
  status: "error",
  message: ATTACHMENT_LIMIT_MESSAGE,
};

const UPLOAD_FAILED: ActionError = {
  status: "error",
  message: "Não foi possível enviar. Envie o arquivo de novo.",
};

const UPLOAD_EXPIRED: ActionError = {
  status: "error",
  message: "O envio demorou demais. Envie o arquivo de novo.",
};

const SUCCESS = { status: "success", data: undefined } as const;

export type AttachmentUpload = SignedUpload & { id: string };

async function expiredOrGone(
  ref: { boardId: string; cardId: string },
  workspaceId: string,
): Promise<ActionError> {
  const card = await db.card.findUnique({
    where: attachmentCardScope(ref, workspaceId),
    select: { id: true },
  });
  return card ? UPLOAD_EXPIRED : CARD_GONE;
}

export async function requestAttachmentUploadAction(
  workspaceId: unknown,
  boardId: unknown,
  cardId: unknown,
  input: unknown,
): Promise<ActionResult<AttachmentUpload>> {
  const actor = await loadActorAllowedTo(workspaceId, "manageCards");
  if (!actor) {
    return FORBIDDEN;
  }

  const ref = parseCardRef(boardId, cardId);
  if (!ref) {
    return CARD_GONE;
  }

  const parsed = attachmentUploadSchema.safeParse(input);
  if (!parsed.success) {
    return invalidFields(parsed.error);
  }
  const { name, size } = parsed.data;
  const contentType = attachmentTypeOfName(name);
  if (contentType === null) {
    return INVALID;
  }
  const key = `${cardAttachmentPrefix(actor.workspaceId, ref.cardId)}${crypto.randomUUID()}.${ATTACHMENT_KEY_EXTENSIONS[contentType]}`;

  const result = await transact(
    async (tx): Promise<ActionResult<{ id: string }>> => {
      if (!(await lockCard(tx, actor.workspaceId, ref))) {
        return CARD_GONE;
      }

      const counted = await tx.$queryRaw<{ count: number }[]>`
        SELECT count(*)::int AS count FROM attachments
        WHERE "cardId" = ${ref.cardId}::uuid
          AND (status = 'UPLOADED' OR "pendingUntil" > statement_timestamp())
      `;
      if ((counted.at(0)?.count ?? 0) >= MAX_ATTACHMENTS) {
        return ATTACHMENT_LIMIT;
      }

      const created = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO attachments
          ("cardId", "uploaderId", key, "originalName", "contentType", size, "pendingUntil")
        VALUES (
          ${ref.cardId}::uuid, ${actor.userId}::uuid, ${key}, ${name},
          ${contentType}, ${size}, statement_timestamp() + interval '1 hour'
        )
        RETURNING id
      `;
      const row = created.at(0);
      return row ? { status: "success", data: { id: row.id } } : UPLOAD_FAILED;
    },
  );
  if (result.status === "error") {
    return finishAttachmentAction(actor.slug, result);
  }

  const upload = await signUpload(key, contentType, size);
  return { status: "success", data: { id: result.data.id, ...upload } };
}

export async function confirmAttachmentUploadAction(
  workspaceId: unknown,
  boardId: unknown,
  cardId: unknown,
  attachmentId: unknown,
): Promise<ActionResult<CardAttachment>> {
  const actor = await loadActorAllowedTo(workspaceId, "manageCards");
  if (!actor) {
    return FORBIDDEN;
  }

  const ref = parseCardRef(boardId, cardId);
  const id = parseAttachmentId(attachmentId);
  if (!ref || id === null) {
    return ATTACHMENT_GONE;
  }

  const pending = await db.attachment.findFirst({
    where: {
      id,
      status: "PENDING",
      uploaderId: actor.userId,
      card: attachmentCardScope(ref, actor.workspaceId),
    },
    select: { key: true, contentType: true, size: true },
  });
  if (!pending) {
    return finishAttachmentAction(
      actor.slug,
      await expiredOrGone(ref, actor.workspaceId),
    );
  }

  const stored = await headObject(pending.key);
  if (
    stored === null ||
    stored.size !== pending.size ||
    stored.contentType !== pending.contentType ||
    stored.contentEncoding !== undefined
  ) {
    await discardPending(id, pending.key);
    return UPLOAD_FAILED;
  }

  const result = await transact(async (tx): Promise<ActionResult> => {
    if (!(await lockCard(tx, actor.workspaceId, ref))) {
      return CARD_GONE;
    }
    const confirmed = await tx.$queryRaw<{ originalName: string }[]>`
      UPDATE attachments
      SET status = 'UPLOADED', "pendingUntil" = NULL, "uploadedAt" = now()
      WHERE id = ${id}::uuid
        AND "cardId" = ${ref.cardId}::uuid
        AND status = 'PENDING'
        AND "pendingUntil" > statement_timestamp()
      RETURNING "originalName"
    `;
    const row = confirmed.at(0);
    if (!row) {
      return UPLOAD_EXPIRED;
    }
    await recordActivity(tx, actor.userId, ref.cardId, {
      type: "ATTACHMENT_ADDED",
      name: row.originalName,
    });
    return SUCCESS;
  });
  if (result.status === "error") {
    return finishAttachmentAction(actor.slug, result);
  }
  revalidateWorkspace(actor.slug);

  const row = await db.attachment.findUnique({
    where: { id },
    select: ATTACHMENT_SELECT,
  });
  const attachment = row && (await toAttachmentWithThumbnail(actor, row));
  return attachment ? { status: "success", data: attachment } : ATTACHMENT_GONE;
}

export async function cancelAttachmentUploadAction(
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
    return SUCCESS;
  }

  const pending = await db.attachment.findFirst({
    where: {
      id,
      status: "PENDING",
      uploaderId: actor.userId,
      card: attachmentCardScope(ref, actor.workspaceId),
    },
    select: { key: true },
  });
  if (pending) {
    await discardPending(id, pending.key);
  }
  return SUCCESS;
}
