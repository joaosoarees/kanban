import "server-only";
import { db } from "@/server/db";
import { deleteObjects, forEachObjectPage } from "@/server/storage";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const ORPHAN_AGE_MS = 60 * 60 * 1000;
const ATTACHMENTS_PREFIX = "attachments/";
const FIRST_CLEANUP_DELAY_MS = 60 * 1000;
const CLEANUP_TIMEOUT_MS = 15 * 60 * 1000;
const CLEANUP_LOCK = "attachment-cleanup";

const cleanup = globalThis as typeof globalThis & {
  attachmentCleanupTimer?: NodeJS.Timeout;
};

async function deleteExpiredUploads() {
  const expired = await db.$queryRaw<{ key: string }[]>`
    DELETE FROM attachments
    WHERE status = 'PENDING' AND "pendingUntil" < now()
    RETURNING key
  `;
  return expired.map(({ key }) => key);
}

async function withCleanupLock(run: () => Promise<void>) {
  await db.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<{ locked: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(hashtext(${CLEANUP_LOCK})) AS locked
      `;
      if (locked.at(0)?.locked === true) {
        await run();
      }
    },
    { timeout: CLEANUP_TIMEOUT_MS },
  );
}

async function deleteOrphanObjects() {
  await forEachObjectPage(ATTACHMENTS_PREFIX, async (objects) => {
    const cutoff = Date.now() - ORPHAN_AGE_MS;
    const old = objects
      .filter(({ lastModified }) => lastModified.getTime() < cutoff)
      .map(({ key }) => key);
    if (old.length === 0) {
      return;
    }
    const kept = await db.$queryRaw<{ key: string }[]>`
      SELECT key FROM attachments WHERE key = ANY(${old}::text[])
    `;
    const keptKeys = new Set(kept.map(({ key }) => key));
    const orphans = old.filter((key) => !keptKeys.has(key));
    await deleteObjects(orphans);
  });
}

async function cleanUp() {
  const expired = await deleteExpiredUploads();
  await deleteObjects(expired);
  await deleteOrphanObjects();
}

export async function cleanUpAttachments() {
  try {
    await withCleanupLock(cleanUp);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "attachment-cleanup-failed",
        error: error instanceof Error ? error.name : "UnknownError",
        message: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}

function runCleanup() {
  void cleanUpAttachments();
}

export function startAttachmentCleanup() {
  if (cleanup.attachmentCleanupTimer !== undefined) {
    return;
  }
  setTimeout(runCleanup, FIRST_CLEANUP_DELAY_MS).unref();
  cleanup.attachmentCleanupTimer = setInterval(runCleanup, CLEANUP_INTERVAL_MS);
  cleanup.attachmentCleanupTimer.unref();
}
