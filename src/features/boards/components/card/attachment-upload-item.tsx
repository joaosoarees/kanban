"use client";

import { CircleAlert, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AttachmentIcon,
  AttachmentName,
} from "@/features/boards/components/card/attachment-item";
import type { UploadRow } from "@/features/boards/lib/upload-row";
import {
  formatFileSize,
  uploadPercent,
} from "@/features/boards/lib/attachment-display";
import { attachmentTypeOfName } from "@/features/boards/lib/attachment-files";

const PROGRESS_STYLE =
  "my-1 h-1 w-full appearance-none overflow-hidden rounded-full bg-muted-strong [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:bg-muted-strong [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand";

function progressText(row: UploadRow) {
  const size = formatFileSize(row.file.size);
  if (row.phase === "waiting") {
    return `Na fila · ${size}`;
  }
  if (row.phase === "finishing") {
    return `Finalizando… · ${size}`;
  }
  return `${uploadPercent(row.loaded, row.file.size)}% de ${size}`;
}

type AttachmentUploadItemProps = {
  row: UploadRow;
  canRetry: boolean;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
};

export function AttachmentUploadItem({
  row,
  canRetry,
  onCancel,
  onRetry,
  onDismiss,
}: AttachmentUploadItemProps) {
  const type = attachmentTypeOfName(row.name);

  if (row.phase === "failed") {
    return (
      <li className="flex min-h-14 items-center gap-2.5 rounded-lg py-1 pr-0.5 pl-1 sm:min-h-13">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-md border border-danger-border bg-danger-bg text-danger-text"
        >
          <CircleAlert className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <AttachmentName name={row.name} />
          <span
            role="alert"
            className="flex items-center gap-1.5 text-[13px]/[18px] text-danger-text"
          >
            {row.message}
          </span>
        </div>
        {canRetry && (
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            aria-label={`Tentar enviar ${row.name} de novo`}
            className="size-11 shrink-0 px-0 text-[13px] sm:h-8 sm:w-auto sm:px-2.5"
          >
            <RefreshCw aria-hidden />
            <span className="sr-only sm:not-sr-only">Tentar de novo</span>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Tirar ${row.name} da lista`}
          onClick={onDismiss}
          className="size-11 shrink-0 text-muted-foreground sm:size-8"
        >
          <X aria-hidden />
        </Button>
      </li>
    );
  }

  const isFinishing = row.phase === "finishing";
  return (
    <li className="flex min-h-14 items-center gap-2.5 rounded-lg py-1 pr-0.5 pl-1 sm:min-h-13">
      {type === null ? null : <AttachmentIcon type={type} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <AttachmentName name={row.name} />
        <progress
          aria-label={`Enviando ${row.name}`}
          value={isFinishing ? row.file.size : row.loaded}
          max={row.file.size}
          className={PROGRESS_STYLE}
        />
        <span className="text-[13px]/[18px] text-fg-muted tabular-nums">
          {progressText(row)}
        </span>
      </div>
      <Button
        type="button"
        variant="ghost"
        disabled={isFinishing}
        onClick={onCancel}
        aria-label={`Cancelar o envio de ${row.name}`}
        className="h-11 shrink-0 px-2.5 text-[13px] text-fg-secondary sm:h-8"
      >
        Cancelar
      </Button>
    </li>
  );
}
