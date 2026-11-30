export type PutResult = "sent" | "failed" | "aborted";

type SignedPut = { url: string; headers: Record<string, string> };

export async function putAttachment(
  upload: SignedPut,
  file: File,
  {
    signal,
    onProgress,
  }: { signal: AbortSignal; onProgress: (loaded: number) => void },
): Promise<PutResult> {
  if (signal.aborted) {
    return "aborted";
  }
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("PUT", upload.url);
    for (const [name, value] of Object.entries(upload.headers)) {
      request.setRequestHeader(name, value);
    }
    request.upload.addEventListener("progress", (event) => {
      onProgress(event.loaded);
    });
    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300) {
        resolve("sent");
        return;
      }
      console.error(
        JSON.stringify({
          event: "attachment-put-refused",
          status: request.status,
        }),
      );
      resolve("failed");
    });
    request.addEventListener("error", () => {
      resolve("failed");
    });
    request.addEventListener("abort", () => {
      resolve("aborted");
    });
    signal.addEventListener(
      "abort",
      () => {
        request.abort();
      },
      { once: true },
    );
    request.send(file);
  });
}
