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
type RemoveResult = ActionResult<{ removed: boolean }>;
const REMOVED: RemoveResult = { status: "success", data: { removed: true } };
const KEPT: RemoveResult = { status: "success", data: { removed: false } };
const THUMBNAIL_RELOAD_GAP_MS = 60_000;
const DOWNLOAD_FRAME_MS = 60_000;

function startDownload(url: string) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.src = url;
  document.body.append(frame);
  window.setTimeout(() => {
    frame.remove();
  }, DOWNLOAD_FRAME_MS);
}

type LocalChanges = {
  added: Map<string, CardAttachment>;
  removed: Set<string>;
};

function withLocalChanges(
  loaded: CardAttachment[],
  { added, removed }: LocalChanges,
) {
  const loadedIds = new Set(loaded.map(({ id }) => id));
  return [
    ...loaded.filter(({ id }) => !removed.has(id)),
    ...[...added.values()].filter(({ id }) => !loadedIds.has(id)),
  ];
}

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

export type AttachmentLookup = CardAttachment | "missing" | "unknown";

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
  const currentUrl = useRef(url);
  const thumbnailsReloaded = useRef<{ url: string | null; at: number } | null>(
    null,
  );
  const localChanges = useRef<LocalChanges>({
    added: new Map(),
    removed: new Set(),
  });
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
    currentUrl.current = url;
  }, [url]);

  useEffect(() => {
    let ignore = false;
    const load = async (listUrl: string, wasLoaded: boolean) => {
      localChanges.current = { added: new Map(), removed: new Set() };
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
      setItems(withLocalChanges(result, localChanges.current));
      setBrokenThumbnails([]);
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

  const remove = async (attachment: CardAttachment): Promise<RemoveResult> => {
    if (cardId === null) {
      return KEPT;
    }
    const result = await runAction(
      async () =>
        deleteAttachmentAction(workspaceId, boardId, cardId, attachment.id),
      DELETE_FAILED,
    );
    if (result.status === "success") {
      localChanges.current.added.delete(attachment.id);
      localChanges.current.removed.add(attachment.id);
      setNotice(null);
      setItems((current) => current.filter(({ id }) => id !== attachment.id));
      return REMOVED;
    }
    if (result.gone === true) {
      setNotice({ tone: "info", message: result.message });
      reload();
      return KEPT;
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
      if (currentUrl.current !== url) {
        return;
      }
      if (response.type === "opaqueredirect") {
        setNotice(null);
        startDownload(downloadUrl);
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
    if (currentUrl.current === url) {
      setNotice({ tone: "error", message: DOWNLOAD_FAILED });
    }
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
      localChanges.current.added.set(attachment.id, attachment);
      setItems((current) =>
        current.some(({ id }) => id === attachment.id)
          ? current
          : [...current, attachment],
      );
    },
    remove,
    download,
    find: async (attachmentId: string): Promise<AttachmentLookup> => {
      if (url === null) {
        return "unknown";
      }
      const result = await fetchAttachments(url);
      if (typeof result === "string") {
        return "unknown";
      }
      return result.find(({ id }) => id === attachmentId) ?? "missing";
    },
    fileUrl: (attachmentId: string) => `${url ?? ""}/${attachmentId}`,
    refuse: (message: string | null) => {
      setNotice(message === null ? null : { tone: "error", message });
    },
    thumbnailFailed: (attachmentId: string) => {
      const last = thumbnailsReloaded.current;
      const now = Date.now();
      if (
        last === null ||
        last.url !== url ||
        now - last.at > THUMBNAIL_RELOAD_GAP_MS
      ) {
        thumbnailsReloaded.current = { url, at: now };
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
