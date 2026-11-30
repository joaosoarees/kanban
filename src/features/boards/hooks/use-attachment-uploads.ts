"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { AttachmentLookup } from "@/features/boards/hooks/use-card-attachments";
import type { CardAttachment } from "@/features/boards/lib/card-attachment";
import { putAttachment } from "@/features/boards/lib/put-attachment";
import { createLimiter } from "@/features/boards/lib/upload-limiter";
import {
  isRetryable,
  newUploadRow,
  wasAborted,
  type UploadRow,
} from "@/features/boards/lib/upload-row";
import {
  cancelAttachmentUploadAction,
  confirmAttachmentUploadAction,
  requestAttachmentUploadAction,
} from "@/features/boards/server/attachment-upload-actions";
import { runAction } from "@/lib/run-action";

const MAX_PARALLEL = 3;
const SEND_FAILED = "Não foi possível enviar.";
const CONFIRM_LOST = "confirm-lost";

type CardRef = { workspaceId: string; boardId: string; cardId: string };

function cancelOnServer(ref: CardRef, attachmentId: string) {
  void runAction(
    async () =>
      cancelAttachmentUploadAction(
        ref.workspaceId,
        ref.boardId,
        ref.cardId,
        attachmentId,
      ),
    SEND_FAILED,
  );
}

type AttachmentUploadsOptions = {
  workspaceId: string;
  boardId: string;
  cardId: string | null;
  onUploaded: (attachment: CardAttachment) => void;
  findUploaded: (attachmentId: string) => Promise<AttachmentLookup>;
  onCardGone: () => void;
};

export function useAttachmentUploads({
  workspaceId,
  boardId,
  cardId,
  onUploaded,
  findUploaded,
  onCardGone,
}: AttachmentUploadsOptions) {
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [rowsCardId, setRowsCardId] = useState(cardId);
  const [controllers] = useState(() => new Map<string, AbortController>());
  const [limiter] = useState(() => createLimiter(MAX_PARALLEL));
  const lastLocalId = useRef(0);

  if (rowsCardId !== cardId) {
    setRowsCardId(cardId);
    setRows([]);
  }

  useEffect(() => {
    const openCard = cardId;
    return () => {
      if (openCard === null) {
        return;
      }
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
    };
  }, [cardId, controllers]);

  const update = (localId: string, change: Partial<UploadRow>) => {
    setRows((current) =>
      current.map((row) =>
        row.localId === localId ? { ...row, ...change } : row,
      ),
    );
  };

  const fail = (
    localId: string,
    message: string,
    canRetry: boolean,
    lostId: string | null = null,
  ) => {
    update(localId, { phase: "failed", message, canRetry, loaded: 0, lostId });
  };

  const finish = (localId: string, attachment: CardAttachment) => {
    setRows((current) => current.filter((row) => row.localId !== localId));
    onUploaded(attachment);
  };

  const settleLostConfirm = async (
    ref: CardRef,
    localId: string,
    attachmentId: string,
    signal: AbortSignal,
  ) => {
    const found = await findUploaded(attachmentId);
    if (wasAborted(signal)) {
      return "settled";
    }
    if (typeof found === "object") {
      finish(localId, found);
      return "settled";
    }
    if (found === "unknown") {
      fail(localId, SEND_FAILED, true, attachmentId);
      return "settled";
    }
    cancelOnServer(ref, attachmentId);
    return "missing";
  };

  const send = async (ref: CardRef, row: UploadRow, signal: AbortSignal) => {
    if (
      row.lostId !== null &&
      (await settleLostConfirm(ref, row.localId, row.lostId, signal)) ===
        "settled"
    ) {
      return;
    }
    const requested = await runAction(
      async () =>
        requestAttachmentUploadAction(
          ref.workspaceId,
          ref.boardId,
          ref.cardId,
          {
            name: row.name,
            size: row.file.size,
          },
        ),
      SEND_FAILED,
    );
    if (requested.status === "error") {
      if (!signal.aborted) {
        if (requested.gone === true) {
          onCardGone();
        }
        fail(row.localId, requested.message, isRetryable(requested));
      }
      return;
    }
    const attachmentId = requested.data.id;
    if (signal.aborted) {
      cancelOnServer(ref, attachmentId);
      return;
    }
    update(row.localId, { phase: "sending" });
    const sent = await putAttachment(requested.data, row.file, {
      signal,
      onProgress: (loaded) => {
        update(row.localId, { loaded });
      },
    });
    if (sent !== "sent" || wasAborted(signal)) {
      cancelOnServer(ref, attachmentId);
      if (sent === "failed") {
        fail(row.localId, SEND_FAILED, true);
      }
      return;
    }
    update(row.localId, { phase: "finishing", loaded: row.file.size });
    const confirmed = await runAction(
      async () =>
        confirmAttachmentUploadAction(
          ref.workspaceId,
          ref.boardId,
          ref.cardId,
          attachmentId,
        ),
      CONFIRM_LOST,
    );
    if (wasAborted(signal)) {
      if (confirmed.status === "error") {
        toast.error(
          confirmed.message === CONFIRM_LOST
            ? `Não foi possível confirmar se “${row.name}” foi anexado ao card.`
            : `“${row.name}” não foi anexado ao card.`,
        );
      }
      return;
    }
    if (confirmed.status === "success") {
      finish(row.localId, confirmed.data);
      return;
    }
    if (confirmed.message === CONFIRM_LOST) {
      if (
        (await settleLostConfirm(ref, row.localId, attachmentId, signal)) ===
        "missing"
      ) {
        fail(row.localId, SEND_FAILED, true, attachmentId);
      }
      return;
    }
    if (confirmed.gone === true) {
      onCardGone();
    }
    fail(row.localId, confirmed.message, isRetryable(confirmed));
  };

  const run = async (row: UploadRow) => {
    if (cardId === null) {
      return;
    }
    const ref = { workspaceId, boardId, cardId };
    const controller = new AbortController();
    controllers.set(row.localId, controller);
    await limiter.acquire();
    try {
      if (!controller.signal.aborted) {
        await send(ref, row, controller.signal);
      }
    } finally {
      limiter.release();
      if (controllers.get(row.localId) === controller) {
        controllers.delete(row.localId);
      }
    }
  };

  const stop = (localId: string) => {
    controllers.get(localId)?.abort();
    controllers.delete(localId);
    setRows((current) => current.filter((row) => row.localId !== localId));
  };

  return {
    rows,
    active: rows.filter(({ phase }) => phase !== "failed"),
    cancellable: rows.filter(
      ({ phase }) => phase === "waiting" || phase === "sending",
    ),
    start: (files: { file: File; name: string }[]) => {
      const added = files.map(({ file, name }): UploadRow => {
        lastLocalId.current += 1;
        return newUploadRow(String(lastLocalId.current), file, name);
      });
      setRows((current) => [...current, ...added]);
      for (const row of added) {
        void run(row);
      }
    },
    cancel: stop,
    dismiss: stop,
    retry: (localId: string) => {
      const row = rows.find((candidate) => candidate.localId === localId);
      if (row === undefined) {
        return;
      }
      const restarted: UploadRow = {
        ...row,
        phase: "waiting",
        loaded: 0,
        message: null,
      };
      update(localId, restarted);
      void run(restarted);
    },
    cancelAll: () => {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
      setRows([]);
    },
  };
}

export type AttachmentUploadsState = ReturnType<typeof useAttachmentUploads>;
