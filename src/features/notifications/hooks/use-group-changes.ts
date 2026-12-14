"use client";

import { useCallback, useRef } from "react";
import * as z from "zod";
import {
  groupChangesSchema,
  type GroupChanges,
} from "@/features/notifications/lib/notification";

export type GroupChangesResult =
  | { status: "ready"; changes: GroupChanges }
  | { status: "failed" }
  | { status: "gone" };

const responseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("success"), data: groupChangesSchema }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

async function fetchGroupChanges(
  notificationId: string,
): Promise<GroupChangesResult | "signed-out"> {
  try {
    const response = await fetch(
      `/api/notifications/${encodeURIComponent(notificationId)}/changes`,
      { cache: "no-store", redirect: "error" },
    );
    if (response.status === 401) {
      return "signed-out";
    }
    if (response.status === 404) {
      return { status: "gone" };
    }
    if (!response.ok) {
      return { status: "failed" };
    }
    const result = responseSchema.parse(await response.json());
    return result.status === "success"
      ? { status: "ready", changes: result.data }
      : { status: "failed" };
  } catch (caught) {
    console.error(caught);
    return { status: "failed" };
  }
}

type GroupChangesOptions = {
  onGone: () => Promise<void>;
  onSignedOut: () => void;
};

export function useGroupChanges({ onGone, onSignedOut }: GroupChangesOptions) {
  const cacheRef = useRef(new Map<string, GroupChanges>());

  const cachedChanges = useCallback(
    (notificationId: string) => cacheRef.current.get(notificationId) ?? null,
    [],
  );

  const loadChanges = useCallback(
    async (notificationId: string): Promise<GroupChangesResult> => {
      const result = await fetchGroupChanges(notificationId);
      if (result === "signed-out") {
        onSignedOut();
        return { status: "failed" };
      }
      if (result.status === "ready") {
        cacheRef.current.set(notificationId, result.changes);
      }
      if (result.status === "gone") {
        void onGone();
      }
      return result;
    },
    [onGone, onSignedOut],
  );

  return { cachedChanges, loadChanges };
}

export type GroupChangesLoader = ReturnType<typeof useGroupChanges>;
