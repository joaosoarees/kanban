import * as z from "zod";
import { codePointLength, hasVisibleText } from "@/lib/text";

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS = 20;
export const ATTACHMENT_NAME_MAX_LENGTH = 200;
export const ATTACHMENT_LIMIT_MESSAGE = `O card já tem ${MAX_ATTACHMENTS} anexos.`;

const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const PPTX =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export const ATTACHMENT_KEY_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "text/csv": "csv",
  [DOCX]: "docx",
  [XLSX]: "xlsx",
  [PPTX]: "pptx",
  "application/zip": "zip",
} as const satisfies Record<string, string>;

export type AttachmentType = keyof typeof ATTACHMENT_KEY_EXTENSIONS;

const NAME_EXTENSION_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  txt: "text/plain",
  csv: "text/csv",
  docx: DOCX,
  xlsx: XLSX,
  pptx: PPTX,
  zip: "application/zip",
} as const satisfies Record<string, AttachmentType>;

export const ATTACHMENT_ACCEPT = Object.keys(NAME_EXTENSION_TYPES)
  .map((extension) => `.${extension}`)
  .join(",");

export function isAttachmentType(value: string): value is AttachmentType {
  return Object.hasOwn(ATTACHMENT_KEY_EXTENSIONS, value);
}

const NAME_TYPES = new Map<string, AttachmentType>(
  Object.entries(NAME_EXTENSION_TYPES),
);

const KEY_TYPES = new Map<string, AttachmentType>(
  Object.entries(ATTACHMENT_KEY_EXTENSIONS).flatMap(
    ([type, extension]): [string, AttachmentType][] =>
      isAttachmentType(type) ? [[extension, type]] : [],
  ),
);

const UNSAFE_IN_NAME = /[\p{Cc}؜‎‏‪-‮⁦-⁩/\\]/u;
const UNSAFE_IN_DOWNLOAD = /[\p{Cc}؜‎‏‪-‮⁦-⁩]/gu;
const ELLIPSIS = "…";

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function attachmentTypeOfName(name: string) {
  return NAME_TYPES.get(extensionOf(name)) ?? null;
}

export function attachmentTypeOfKey(key: string) {
  return KEY_TYPES.get(extensionOf(key)) ?? null;
}

export function isImageType(type: AttachmentType) {
  return type.startsWith("image/");
}

export function shortenAttachmentName(name: string) {
  const characters = Array.from(name);
  if (characters.length <= ATTACHMENT_NAME_MAX_LENGTH) {
    return name;
  }
  const extension =
    attachmentTypeOfName(name) === null ? "" : `.${extensionOf(name)}`;
  const stem = characters.slice(0, characters.length - extension.length);
  const kept = ATTACHMENT_NAME_MAX_LENGTH - extension.length - 1;
  const head = Math.ceil(kept / 2);
  const tail = kept - head;
  return [...stem.slice(0, head), ELLIPSIS, ...stem.slice(stem.length - tail)]
    .join("")
    .concat(extension);
}

export const attachmentUploadSchema = z.object({
  name: z
    .string()
    .refine((name) => name.isWellFormed(), "Remova os caracteres inválidos.")
    .refine(hasVisibleText, "O arquivo precisa de um nome.")
    .refine(
      (name) => !UNSAFE_IN_NAME.test(name),
      "Remova os caracteres inválidos.",
    )
    .refine(
      (name) => codePointLength(name) <= ATTACHMENT_NAME_MAX_LENGTH,
      `Use no máximo ${ATTACHMENT_NAME_MAX_LENGTH} caracteres no nome.`,
    )
    .refine(
      (name) => attachmentTypeOfName(name) !== null,
      "Esse tipo de arquivo não é aceito.",
    ),
  size: z
    .int()
    .min(1, "O arquivo está vazio.")
    .max(MAX_ATTACHMENT_BYTES, "O arquivo passa de 10 MB."),
});

export function downloadName(originalName: string, key: string) {
  const stem = originalName
    .replace(UNSAFE_IN_DOWNLOAD, "")
    .replaceAll(/[\\/]/gu, "_")
    .replace(/\.[^.]*$/u, "")
    .trim();
  return `${stem || "arquivo"}.${extensionOf(key)}`;
}

export function contentDisposition(
  kind: "attachment" | "inline",
  fileName: string,
) {
  const fallback = fileName.replaceAll(/[^A-Za-z0-9._ -]/gu, "_");
  const encoded = encodeURIComponent(fileName).replaceAll(
    /['()*]/gu,
    (character) =>
      `%${(character.codePointAt(0) ?? 0).toString(16).toUpperCase()}`,
  );
  return `${kind}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
