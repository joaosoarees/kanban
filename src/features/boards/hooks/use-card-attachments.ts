"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import * as z from "zod";
import {
  isAttachmentType,
  type AttachmentType,
} from "@/features/boards/lib/attachment-files";
import type { CardAttachment } from "@/features/boards/lib/card-attachment";
import { deleteAttachmentAction } from "@/features/boards/server/attachment-actions";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const DELETE_FAILED = "Não foi possível excluir o anexo. Tente de novo.";
const DOWNLOAD_FAILED = "Não foi possível baixar o anexo. Tente de novo.";
const DOWNLOAD_GONE = "Esse anexo não existe mais. A lista foi atualizada.";
const RELOAD_FAILED =
  "Não foi possível atualizar os anexos. Feche e abra o card de novo.";
const CLOSED: ActionResult = { status: "success", data: undefined };

const attachmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  contentType: z.custom<AttachmentType>(
    (value) => typeof value === "string" && isAttachmentType(value),
  ),
  size: z.number(),
  uploadedAt: z.string(),
  uploader: z.object({ id: z.string(), name: z.string() }).nullable(),
  thumbnailUrl: z.string().nullable(),
  byViewer: z.boolean(),
  canDelete: z.boolean(),
});

const listSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("success"), data: z.array(attachmentSchema) }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

type ListStatus = "loading" | "reloading" | "failed" | "ready";

export type AttachmentNotice = { tone: "error" | "info"; message: string };

async function fetchAttachments(
  url: string,
): Promise<CardAttachment[] | "gone" | "failed"> {
  try {
    const response = await fetch(url, { cache: "no-store", redirect: "error" });
    if (response.status === 401 || response.status === 404) {
      return "gone";
    }
    const result = listSchema.parse(await response.json());
    return result.status === "success" ? result.data : "failed";
  } catch (caught) {
    console.error(caught);
    return "failed";
  }
}

type CardAttachmentsOptions = {
  workspaceId: string;
  boardId: string;
  cardId: string | null;
  onCardGone: () => void;
};

export function useCardAttachments({
  workspaceId,
  boardId,
  cardId,
  onCardGone,
}: CardAttachmentsOptions) {
  const url =
    cardId === null
      ? null
      : `/api/workspaces/${workspaceId}/boards/${boardId}/cards/${cardId}/attachments`;
  const [status, setStatus] = useState<ListStatus>("loading");
  const [items, setItems] = useState<CardAttachment[]>([]);
  const [notice, setNotice] = useState<AttachmentNotice | null>(null);
  const [brokenThumbnails, setBrokenThumbnails] = useState<string[]>([]);
  const [loadedUrl, setLoadedUrl] = useState(url);
  const cardGone = useEffectEvent(onCardGone);
  const thumbnailsRetriedFor = useRef<string | null>(null);
  const fetching =
    status === "loading" || status === "reloading" ? status : null;

  if (loadedUrl !== url) {
    setLoadedUrl(url);
    setStatus("loading");
    setItems([]);
    setNotice(null);
    setBrokenThumbnails([]);
  }

  useEffect(() => {
    let ignore = false;
    const load = async (listUrl: string, wasLoaded: boolean) => {
      const result = await fetchAttachments(listUrl);
      if (ignore) {
        return;
      }
      if (result === "gone") {
        cardGone();
        return;
      }
      if (result === "failed") {
        if (wasLoaded) {
          setNotice({ tone: "error", message: RELOAD_FAILED });
          setStatus("ready");
        } else {
          setStatus("failed");
        }
        return;
      }
      setItems(result);
      setStatus("ready");
    };
    if (url !== null && fetching !== null) {
      void load(url, fetching === "reloading");
    }
    return () => {
      ignore = true;
    };
  }, [url, fetching]);

  const reload = () => {
    setStatus((current) => (current === "ready" ? "reloading" : current));
  };

  const remove = async (attachment: CardAttachment): Promise<ActionResult> => {
    if (cardId === null) {
      return CLOSED;
    }
    const result = await runAction(
      async () =>
        deleteAttachmentAction(workspaceId, boardId, cardId, attachment.id),
      DELETE_FAILED,
    );
    if (result.status === "success") {
      setNotice(null);
      setItems((current) => current.filter(({ id }) => id !== attachment.id));
      return result;
    }
    if (result.gone === true) {
      setNotice({ tone: "info", message: result.message });
      reload();
      return CLOSED;
    }
    return result;
  };

  const download = async (attachment: CardAttachment) => {
    if (url === null) {
      return;
    }
    const downloadUrl = `${url}/${attachment.id}`;
    try {
      const response = await fetch(downloadUrl, {
        cache: "no-store",
        redirect: "manual",
      });
      if (response.type === "opaqueredirect") {
        setNotice(null);
        window.location.assign(downloadUrl);
        return;
      }
      if (response.status === 404) {
        setNotice({ tone: "info", message: DOWNLOAD_GONE });
        reload();
        return;
      }
      if (response.status === 401) {
        onCardGone();
        return;
      }
    } catch (caught) {
      console.error(caught);
    }
    setNotice({ tone: "error", message: DOWNLOAD_FAILED });
  };

  return {
    status,
    items,
    notice,
    brokenThumbnails,
    retry: () => {
      setStatus("loading");
    },
    added: (attachment: CardAttachment) => {
      setItems((current) =>
        current.some(({ id }) => id === attachment.id)
          ? current
          : [...current, attachment],
      );
    },
    remove,
    download,
    fileUrl: (attachmentId: string) => `${url ?? ""}/${attachmentId}`,
    refuse: (message: string | null) => {
      setNotice(message === null ? null : { tone: "error", message });
    },
    thumbnailFailed: (attachmentId: string) => {
      if (thumbnailsRetriedFor.current !== url) {
        thumbnailsRetriedFor.current = url;
        reload();
        return;
      }
      setBrokenThumbnails((current) =>
        current.includes(attachmentId) ? current : [...current, attachmentId],
      );
    },
  };
}

export type CardAttachmentsState = ReturnType<typeof useCardAttachments>;
