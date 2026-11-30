import "server-only";
import {
  attachmentTypeOfKey,
  contentDisposition,
  downloadName,
  isImageType,
} from "@/features/boards/lib/attachment-files";
import {
  toCardAttachment,
  type AttachmentRow,
  type AttachmentViewer,
  type CardAttachment,
} from "@/features/boards/lib/card-attachment";
import { attachmentCardScope } from "@/features/boards/server/attachments";
import { db } from "@/server/db";
import { signDownload } from "@/server/storage";

const THUMBNAIL_SECONDS = 15 * 60;
const DOWNLOAD_SECONDS = 60;

export const ATTACHMENT_SELECT = {
  id: true,
  key: true,
  originalName: true,
  size: true,
  uploadedAt: true,
  uploader: { select: { id: true, name: true } },
} as const;

export type AttachmentDisposition = "attachment" | "inline";

async function signAttachment(
  row: { key: string; originalName: string },
  disposition: AttachmentDisposition,
  expiresIn: number,
) {
  const contentType = attachmentTypeOfKey(row.key);
  if (contentType === null) {
    return null;
  }
  const shown =
    disposition === "inline" && isImageType(contentType)
      ? "inline"
      : "attachment";
  return signDownload(row.key, {
    contentType,
    disposition: contentDisposition(
      shown,
      downloadName(row.originalName, row.key),
    ),
    expiresIn,
  });
}

export async function toAttachmentWithThumbnail(
  viewer: AttachmentViewer,
  row: AttachmentRow,
) {
  const contentType = attachmentTypeOfKey(row.key);
  const thumbnailUrl =
    contentType !== null && isImageType(contentType)
      ? await signAttachment(row, "inline", THUMBNAIL_SECONDS)
      : null;
  return toCardAttachment(viewer, row, thumbnailUrl);
}

export async function getCardAttachments(
  viewer: AttachmentViewer,
  ref: { boardId: string; cardId: string },
): Promise<CardAttachment[] | null> {
  const card = await db.card.findUnique({
    where: attachmentCardScope(ref, viewer.workspaceId),
    select: { id: true },
  });
  if (!card) {
    return null;
  }

  const rows = await db.attachment.findMany({
    where: { cardId: card.id, status: "UPLOADED" },
    orderBy: [{ uploadedAt: "asc" }, { id: "asc" }],
    select: ATTACHMENT_SELECT,
  });
  const attachments = await Promise.all(
    rows.map(async (row) => toAttachmentWithThumbnail(viewer, row)),
  );
  return attachments.filter((attachment) => attachment !== null);
}

export async function getAttachmentDownloadUrl(
  workspaceId: string,
  ref: { boardId: string; cardId: string },
  attachmentId: string,
  disposition: AttachmentDisposition,
) {
  const row = await db.attachment.findFirst({
    where: {
      id: attachmentId,
      status: "UPLOADED",
      card: attachmentCardScope(ref, workspaceId),
    },
    select: { key: true, originalName: true },
  });
  return row === null
    ? null
    : signAttachment(row, disposition, DOWNLOAD_SECONDS);
}
