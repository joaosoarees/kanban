import { ATTACHMENT_LIMIT_MESSAGE } from "@/features/boards/lib/attachment-files";
import { FORBIDDEN, type ActionError } from "@/lib/action-result";

export type UploadPhase = "waiting" | "sending" | "finishing" | "failed";

export type UploadRow = {
  localId: string;
  file: File;
  name: string;
  phase: UploadPhase;
  loaded: number;
  message: string | null;
  canRetry: boolean;
  lostId: string | null;
};

export function newUploadRow(localId: string, file: File, name: string) {
  return {
    localId,
    file,
    name,
    phase: "waiting",
    loaded: 0,
    message: null,
    canRetry: false,
    lostId: null,
  } satisfies UploadRow;
}

export function wasAborted(signal: AbortSignal) {
  return signal.aborted;
}

export function isRetryable(error: ActionError) {
  return (
    error.gone !== true &&
    error.fieldErrors === undefined &&
    error.message !== ATTACHMENT_LIMIT_MESSAGE &&
    error.message !== FORBIDDEN.message
  );
}
