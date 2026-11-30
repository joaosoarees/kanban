"use client";

import { CircleAlert, Paperclip, RefreshCw } from "lucide-react";
import { useRef, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AttachmentItem } from "@/features/boards/components/card/attachment-item";
import { AttachmentUploadItem } from "@/features/boards/components/card/attachment-upload-item";
import type { AttachmentUploadsState } from "@/features/boards/hooks/use-attachment-uploads";
import type { CardAttachmentsState } from "@/features/boards/hooks/use-card-attachments";
import { useFocusAfterRemove } from "@/features/boards/hooks/use-focus-after-remove";
import { useToday } from "@/features/boards/hooks/use-today";
import { chooseAttachments } from "@/features/boards/lib/attachment-display";
import {
  ATTACHMENT_ACCEPT,
  MAX_ATTACHMENTS,
} from "@/features/boards/lib/attachment-files";
import { cn } from "@/lib/utils";

const HINT = "Imagens, PDF, Office, texto e ZIP, até 10 MB";

type CardAttachmentsProps = {
  cardId: string;
  knownCount: number;
  attachments: CardAttachmentsState;
  uploads: AttachmentUploadsState;
};

export function CardAttachments({
  cardId,
  knownCount,
  attachments,
  uploads,
}: CardAttachmentsProps) {
  const today = useToday();
  const inputRef = useRef<HTMLInputElement>(null);
  const { items, status, notice } = attachments;
  const uploadRows = uploads.rows.filter(
    ({ lostId }) => lostId === null || !items.some(({ id }) => id === lostId),
  );
  const { listRef, fallbackRef, headingRef, keepFocusFrom, forget } =
    useFocusAfterRemove(items, uploadRows);
  const isLoaded = status === "ready" || status === "reloading";
  const count = isLoaded ? items.length : knownCount;
  const freeSlots = MAX_ATTACHMENTS - items.length - uploads.active.length;
  const isFull = isLoaded && freeSlots <= 0;
  const headingId = `${cardId}-attachments`;
  const messageId = `${cardId}-attachments-message`;

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) {
      return;
    }
    const chosen = chooseAttachments(files, freeSlots);
    attachments.refuse(chosen.message);
    uploads.start(
      chosen.accepted.flatMap(({ index, name }) => {
        const file = files.at(index);
        return file === undefined ? [] : [{ file, name }];
      }),
    );
  };

  return (
    <section
      aria-labelledby={headingId}
      className="flex shrink-0 flex-col gap-2"
    >
      <div className="flex h-6 items-center gap-2.5">
        <h3
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className="text-sm font-medium"
        >
          Anexos
        </h3>
        {count > 0 && (
          <span className="text-[13px] font-medium text-fg-muted tabular-nums">
            {count}
          </span>
        )}
      </div>

      {status === "loading" && knownCount > 0 && (
        <output className="flex flex-col">
          <span className="sr-only">Carregando os anexos…</span>
          {Array.from(
            { length: Math.min(knownCount, MAX_ATTACHMENTS) },
            (_, index) => (
              <span
                key={index}
                aria-hidden
                className="flex h-14 items-center gap-2.5 pl-1 sm:h-13"
              >
                <Skeleton className="size-11 rounded-md bg-muted-strong" />
                <span className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3 w-[55%] bg-muted-strong" />
                  <Skeleton className="h-2.5 w-[35%] bg-muted-strong" />
                </span>
              </span>
            ),
          )}
        </output>
      )}

      {status === "failed" && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2.5 rounded-lg border border-danger-border bg-danger-bg px-3 py-2.5 text-sm text-danger-text"
        >
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          Não foi possível carregar os anexos.
          <Button
            variant="outline"
            onClick={attachments.retry}
            className="ml-auto h-11 px-2.5 text-[13px] text-foreground sm:h-8"
          >
            <RefreshCw aria-hidden />
            Tentar de novo
          </Button>
        </div>
      )}

      {(items.length > 0 || uploadRows.length > 0) && (
        <ul ref={listRef} className="flex flex-col gap-0.5">
          {items.map((attachment, index) => (
            <AttachmentItem
              key={attachment.id}
              attachment={attachment}
              today={today}
              fileUrl={attachments.fileUrl(attachment.id)}
              thumbnailBroken={attachments.brokenThumbnails.includes(
                attachment.id,
              )}
              onThumbnailFailed={() => {
                attachments.thumbnailFailed(attachment.id);
              }}
              onDownload={() => {
                void attachments.download(attachment);
              }}
              onDelete={async () => {
                keepFocusFrom(index, attachment.id);
                const result = await attachments.remove(attachment);
                if (result.status === "error") {
                  forget();
                }
                return result;
              }}
            />
          ))}
          {uploadRows.map((row, index) => (
            <AttachmentUploadItem
              key={row.localId}
              row={row}
              canRetry={row.canRetry && (!isFull || row.lostId !== null)}
              onCancel={() => {
                keepFocusFrom(items.length + index, row.localId);
                uploads.cancel(row.localId);
              }}
              onRetry={() => {
                uploads.retry(row.localId);
              }}
              onDismiss={() => {
                keepFocusFrom(items.length + index, row.localId);
                uploads.dismiss(row.localId);
              }}
            />
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          ref={fallbackRef}
          type="button"
          variant="ghost"
          disabled={!isLoaded || isFull}
          aria-describedby={messageId}
          onClick={() => inputRef.current?.click()}
          className="h-11 gap-1.5 px-2 text-fg-secondary sm:h-8"
        >
          <Paperclip aria-hidden />
          Anexar arquivo
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ATTACHMENT_ACCEPT}
          tabIndex={-1}
          aria-hidden
          onChange={choose}
          className="hidden"
        />
        <span
          id={messageId}
          aria-live="polite"
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 text-[13px]/5 text-fg-muted"
        >
          {isFull && (
            <span className="flex items-center gap-1.5">
              <CircleAlert aria-hidden className="size-3.5 shrink-0" />
              Limite de {MAX_ATTACHMENTS} anexos{notice === null ? "" : "."}
            </span>
          )}
          {notice === null ? (
            !isFull && HINT
          ) : (
            <span className={cn(notice.tone === "error" && "text-danger-text")}>
              {notice.message}
            </span>
          )}
        </span>
      </div>
    </section>
  );
}
