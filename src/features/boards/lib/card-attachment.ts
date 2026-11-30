import {
  attachmentTypeOfKey,
  type AttachmentType,
} from "@/features/boards/lib/attachment-files";
import { can } from "@/features/workspaces/lib/permissions";
import type { Role } from "@/generated/prisma/enums";

export type AttachmentViewer = {
  userId: string;
  workspaceId: string;
  role: Role;
};

export type CardAttachment = {
  id: string;
  name: string;
  contentType: AttachmentType;
  size: number;
  uploadedAt: string;
  uploader: { id: string; name: string } | null;
  thumbnailUrl: string | null;
  byViewer: boolean;
  canDelete: boolean;
};

export type AttachmentRow = {
  id: string;
  key: string;
  originalName: string;
  size: number;
  uploadedAt: Date | null;
  uploader: { id: string; name: string } | null;
};

export function toCardAttachment(
  viewer: AttachmentViewer,
  row: AttachmentRow,
  thumbnailUrl: string | null,
): CardAttachment | null {
  const contentType = attachmentTypeOfKey(row.key);
  if (contentType === null || row.uploadedAt === null) {
    return null;
  }
  return {
    id: row.id,
    name: row.originalName,
    contentType,
    size: row.size,
    uploadedAt: row.uploadedAt.toISOString(),
    uploader: row.uploader,
    thumbnailUrl,
    byViewer: row.uploader?.id === viewer.userId,
    canDelete:
      row.uploader?.id === viewer.userId ||
      can(viewer.role, "deleteAnyAttachment"),
  };
}
