"use client";

import { useEffect, useRef, useState } from "react";
import type { AttachmentLookup } from "@/features/boards/hooks/use-card-attachments";
import { ATTACHMENT_LIMIT_MESSAGE } from "@/features/boards/lib/attachment-files";
import type { CardAttachment } from "@/features/boards/lib/card-attachment";
import { putAttachment } from "@/features/boards/lib/put-attachment";
import { createLimiter } from "@/features/boards/lib/upload-limiter";
import {
  cancelAttachmentUploadAction,
  confirmAttachmentUploadAction,
  requestAttachmentUploadAction,
} from "@/features/boards/server/attachment-upload-actions";
import { FORBIDDEN, type ActionError } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const MAX_PARALLEL = 3;
const SEND_FAILED = "Não foi possível enviar.";
const CONFIRM_LOST = "confirm-lost";

export type UploadPhase = "waiting" | "sending" | "finishing" | "failed";

export type UploadRow = {
  localId: string;
  file: File;
  name: string;
  phase: UploadPhase;
  loaded: number;
  message: string | null;
  canRetry: boolean;
};

type CardRef = { workspaceId: string; boardId: string; cardId: string };

function wasAborted(signal: AbortSignal) {
  return signal.aborted;
}

function isRetryable(error: ActionError) {
  return (
    error.gone !== true &&
    error.fieldErrors === undefined &&
    error.message !== ATTACHMENT_LIMIT_MESSAGE &&
    error.message !== FORBIDDEN.message
  );
}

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
  const controllers = useRef(new Map<string, AbortController>());
  const limiter = useRef(createLimiter(MAX_PARALLEL));
  const lastLocalId = useRef(0);

  if (rowsCardId !== cardId) {
    setRowsCardId(cardId);
    setRows([]);
  }

  useEffect(() => {
    const running = controllers.current;
    const openCard = cardId;
    return () => {
      if (openCard === null) {
        return;
      }
      for (const controller of running.values()) {
        controller.abort();
      }
      running.clear();
    };
  }, [cardId]);

  const update = (localId: string, change: Partial<UploadRow>) => {
    setRows((current) =>
      current.map((row) =>
        row.localId === localId ? { ...row, ...change } : row,
      ),
    );
  };

  const fail = (localId: string, message: string, canRetry: boolean) => {
    update(localId, { phase: "failed", message, canRetry, loaded: 0 });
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
      return;
    }
    if (typeof found === "object") {
      finish(localId, found);
      return;
    }
    if (found === "missing") {
      cancelOnServer(ref, attachmentId);
    }
    fail(localId, SEND_FAILED, true);
  };

  const send = async (ref: CardRef, row: UploadRow, signal: AbortSignal) => {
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
      return;
    }
    if (confirmed.status === "success") {
      finish(row.localId, confirmed.data);
      return;
    }
    if (confirmed.message === CONFIRM_LOST) {
      await settleLostConfirm(ref, row.localId, attachmentId, signal);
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
    controllers.current.set(row.localId, controller);
    await limiter.current.acquire();
    try {
      if (!controller.signal.aborted) {
        await send(ref, row, controller.signal);
      }
    } finally {
      limiter.current.release();
      if (controllers.current.get(row.localId) === controller) {
        controllers.current.delete(row.localId);
      }
    }
  };

  const stop = (localId: string) => {
    controllers.current.get(localId)?.abort();
    controllers.current.delete(localId);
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
        return {
          localId: String(lastLocalId.current),
          file,
          name,
          phase: "waiting",
          loaded: 0,
          message: null,
          canRetry: false,
        };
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
      for (const controller of controllers.current.values()) {
        controller.abort();
      }
      controllers.current.clear();
      setRows([]);
    },
  };
}

export type AttachmentUploadsState = ReturnType<typeof useAttachmentUploads>;
