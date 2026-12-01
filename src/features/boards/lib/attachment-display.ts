import {
  ATTACHMENT_LIMIT_MESSAGE,
  attachmentTypeOfName,
  attachmentUploadSchema,
  MAX_ATTACHMENT_BYTES,
  shortenAttachmentName,
} from "@/features/boards/lib/attachment-files";

const KIB = 1024;
const MIB = KIB * KIB;
const megabytes = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatFileSize(bytes: number) {
  if (bytes < KIB) {
    return `${bytes} B`;
  }
  const kilobytes = Math.round(bytes / KIB);
  if (kilobytes < KIB) {
    return `${kilobytes} KB`;
  }
  return `${megabytes.format(bytes / MIB)} MB`;
}

export function splitAttachmentName(name: string) {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || attachmentTypeOfName(name) === null) {
    return { stem: name, extension: "" };
  }
  return { stem: name.slice(0, dot), extension: name.slice(dot) };
}

export function uploadPercent(loaded: number, total: number) {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((loaded * 100) / total));
}

export type ChosenAttachment =
  { status: "accepted"; name: string } | { status: "refused"; message: string };

export function checkChosenAttachment(
  originalName: string,
  size: number,
): ChosenAttachment {
  const name = shortenAttachmentName(originalName);
  const parsed = attachmentUploadSchema.safeParse({ name, size });
  if (parsed.success) {
    return { status: "accepted", name: parsed.data.name };
  }
  const quoted = `“${originalName}”`;
  if (size > MAX_ATTACHMENT_BYTES) {
    const shown = formatFileSize(size);
    const limit = formatFileSize(MAX_ATTACHMENT_BYTES);
    return {
      status: "refused",
      message: `${quoted} tem ${shown === limit ? `mais de ${limit}` : shown}. O limite é ${limit}.`,
    };
  }
  if (size === 0) {
    return { status: "refused", message: `${quoted} está vazio.` };
  }
  if (attachmentTypeOfName(name) === null) {
    return {
      status: "refused",
      message: `${quoted} não é aceito. Envie imagens, PDF, Office, texto ou ZIP.`,
    };
  }
  const issue = parsed.error.issues.at(0)?.message ?? "Confira o arquivo.";
  return { status: "refused", message: `${quoted}: ${issue}` };
}

export type ChosenAttachments = {
  accepted: { index: number; name: string }[];
  message: string | null;
};

export function chooseAttachments(
  files: { name: string; size: number }[],
  freeSlots: number,
): ChosenAttachments {
  const refused: string[] = [];
  const allowed: { index: number; name: string }[] = [];
  for (const [index, file] of files.entries()) {
    const chosen = checkChosenAttachment(file.name, file.size);
    if (chosen.status === "accepted") {
      allowed.push({ index, name: chosen.name });
    } else {
      refused.push(chosen.message);
    }
  }
  const accepted = allowed.slice(0, Math.max(0, freeSlots));
  const leftOut = allowed.length - accepted.length;
  const parts: string[] = [];
  const firstRefusal = refused.at(0);
  if (firstRefusal !== undefined) {
    parts.push(firstRefusal);
  }
  if (refused.length === 2) {
    parts.push("Outro arquivo também foi recusado.");
  } else if (refused.length > 2) {
    parts.push(`Outros ${refused.length - 1} arquivos também foram recusados.`);
  }
  if (leftOut > 0 && accepted.length === 0) {
    parts.push(ATTACHMENT_LIMIT_MESSAGE);
  } else if (leftOut > 0) {
    parts.push(
      `O card só tinha espaço para mais ${accepted.length === 1 ? "1 anexo" : `${accepted.length} anexos`}; ${leftOut === 1 ? "1 arquivo ficou" : `${leftOut} arquivos ficaram`} de fora.`,
    );
  }
  return { accepted, message: parts.length === 0 ? null : parts.join(" ") };
}
