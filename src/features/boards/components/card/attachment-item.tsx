"use client";

import {
  Download,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Presentation,
  X,
} from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  formatFileSize,
  splitAttachmentName,
} from "@/features/boards/lib/attachment-display";
import {
  isImageType,
  type AttachmentType,
} from "@/features/boards/lib/attachment-files";
import type { CardAttachment } from "@/features/boards/lib/card-attachment";
import { formatCommentDate } from "@/features/boards/lib/comment-date";
import type { ActionResult } from "@/lib/action-result";

function TypeIcon({ type }: { type: AttachmentType }) {
  if (isImageType(type)) {
    return <FileImage className="size-5" />;
  }
  if (type === "text/csv" || type.endsWith("spreadsheetml.sheet")) {
    return <FileSpreadsheet className="size-5" />;
  }
  if (type.endsWith("presentationml.presentation")) {
    return <Presentation className="size-5" />;
  }
  if (type === "application/zip") {
    return <FileArchive className="size-5" />;
  }
  return <FileText className="size-5" />;
}

export function AttachmentName({ name }: { name: string }) {
  const { stem, extension } = splitAttachmentName(name);
  return (
    <span title={name} className="flex min-w-0 text-sm/5 font-medium">
      <span className="truncate whitespace-pre">{stem}</span>
      <span className="shrink-0 whitespace-pre">{extension}</span>
    </span>
  );
}

export function AttachmentIcon({ type }: { type: AttachmentType }) {
  return (
    <span
      aria-hidden
      className="flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-fg-muted"
    >
      <TypeIcon type={type} />
    </span>
  );
}

type AttachmentItemProps = {
  attachment: CardAttachment;
  today: string | null;
  fileUrl: string;
  thumbnailBroken: boolean;
  onThumbnailFailed: () => void;
  onDownload: () => void;
  onDelete: () => Promise<ActionResult<{ removed: boolean }>>;
};

export function AttachmentItem({
  attachment,
  today,
  fileUrl,
  thumbnailBroken,
  onThumbnailFailed,
  onDownload,
  onDelete,
}: AttachmentItemProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const wasDeleted = useRef(false);
  const { name, uploader, thumbnailUrl } = attachment;
  const author =
    uploader === null
      ? "Conta removida"
      : attachment.byViewer
        ? `${uploader.name} (você)`
        : uploader.name;
  const showThumbnail = thumbnailUrl !== null && !thumbnailBroken;

  return (
    <li className="flex min-h-14 items-center gap-2.5 rounded-lg py-1 pr-0.5 pl-1 hover:bg-muted sm:min-h-13">
      {showThumbnail ? (
        <a
          href={`${fileUrl}?disposition=inline`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir ${name} numa aba nova`}
          className="size-11 shrink-0 cursor-zoom-in overflow-hidden rounded-md border border-border bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-hidden"
        >
          <Image
            src={thumbnailUrl}
            alt=""
            width={44}
            height={44}
            unoptimized
            onError={onThumbnailFailed}
            className="size-full object-cover"
          />
        </a>
      ) : (
        <AttachmentIcon type={attachment.contentType} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <AttachmentName name={name} />
        <span className="flex flex-wrap gap-x-1 text-[13px]/[18px] text-fg-muted tabular-nums sm:block sm:truncate">
          <span>
            {formatFileSize(attachment.size)} · {author}
          </span>{" "}
          <span>
            <span className="max-sm:hidden">· </span>
            {formatCommentDate(new Date(attachment.uploadedAt), today)}
          </span>
        </span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Baixar ${name}`}
        onClick={onDownload}
        className="size-11 shrink-0 text-muted-foreground sm:size-8"
      >
        <Download aria-hidden />
      </Button>
      {attachment.canDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Excluir ${name}`}
          onClick={() => {
            setIsDeleting(true);
          }}
          className="size-11 shrink-0 text-muted-foreground sm:size-8"
        >
          <X aria-hidden />
        </Button>
      )}
      <ConfirmDialog
        open={isDeleting}
        onOpenChange={setIsDeleting}
        title="Excluir anexo?"
        description={`“${name}” sai do card para todos do quadro. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir anexo"
        pendingLabel="Excluindo anexo…"
        finalFocus={() => !wasDeleted.current}
        onConfirm={async () => {
          const result = await onDelete();
          if (result.status === "error") {
            return result;
          }
          wasDeleted.current = result.data.removed;
          setIsDeleting(false);
          return { status: "success", data: undefined };
        }}
      />
    </li>
  );
}
