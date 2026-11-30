import { describe, expect, it } from "vitest";
import {
  attachmentTypeOfKey,
  attachmentTypeOfName,
  attachmentUploadSchema,
  contentDisposition,
  downloadName,
  MAX_ATTACHMENT_BYTES,
  shortenAttachmentName,
  type AttachmentType,
} from "./attachment-files";

const KEY =
  "attachments/01a21e59-e2f6-7657-b816-ce9f42cd41d0/01a21e59-e2f8-70a9-8d18-85355a81bff8/01a21e59-e2f9-7d3c-9a0e-6c1f1d0a2b3c";

describe("attachmentTypeOfName", () => {
  it.each<[string, AttachmentType]>([
    ["Relatório final.PDF", "application/pdf"],
    ["foto.jpeg", "image/jpeg"],
    ["foto.jpg", "image/jpeg"],
    [
      "planilha.v2.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ],
  ])("should read the type of %s from its extension", (name, type) => {
    expect(attachmentTypeOfName(name)).toBe(type);
  });

  it.each([
    "instalador.exe",
    "sem-extensao",
    "pagina.html",
    "arquivo.toString",
  ])("should refuse %s", (name) => {
    expect(attachmentTypeOfName(name)).toBe(null);
  });
});

describe("attachmentTypeOfKey", () => {
  it("should read the type from the key extension", () => {
    expect(attachmentTypeOfKey(`${KEY}.jpg`)).toBe("image/jpeg");
  });

  it("should refuse an extension that only a file name may have", () => {
    expect(attachmentTypeOfKey(`${KEY}.jpeg`)).toBe(null);
  });
});

describe("shortenAttachmentName", () => {
  it("should keep a name of 200 characters", () => {
    const name = `${"a".repeat(196)}.pdf`;

    expect(shortenAttachmentName(name)).toBe(name);
  });

  it("should cut the middle of a longer name and keep its extension", () => {
    const name = `${"a".repeat(150)}${"b".repeat(150)}.pdf`;

    const shortened = shortenAttachmentName(name);

    expect(shortened).toBe(`${"a".repeat(98)}…${"b".repeat(97)}.pdf`);
  });

  it("should count emoji as one character and never split them", () => {
    const name = `${"😀".repeat(250)}.png`;

    const shortened = shortenAttachmentName(name);

    expect(Array.from(shortened)).toHaveLength(200);
    expect(shortened.isWellFormed()).toBe(true);
    expect(shortened.endsWith("😀.png")).toBe(true);
  });
});

describe("attachmentUploadSchema", () => {
  it("should accept a file of exactly 10 MB", () => {
    const parsed = attachmentUploadSchema.safeParse({
      name: "contrato.pdf",
      size: MAX_ATTACHMENT_BYTES,
    });

    expect(parsed.success).toBe(true);
  });

  it.each([
    ["a slash", { name: "a/b.pdf", size: 10 }],
    ["a backslash", { name: "a\\b.pdf", size: 10 }],
    ["a bidirectional control", { name: "fatura‮fdp.exe.pdf", size: 10 }],
    ["a blank name", { name: "​​", size: 10 }],
    ["201 characters", { name: `${"a".repeat(197)}.pdf`, size: 10 }],
    ["a type outside the list", { name: "script.js", size: 10 }],
    ["an empty file", { name: "vazio.txt", size: 0 }],
    [
      "a file over 10 MB",
      { name: "video.zip", size: MAX_ATTACHMENT_BYTES + 1 },
    ],
    ["a fractional size", { name: "nota.txt", size: 1.5 }],
  ])("should refuse %s", (_case, input) => {
    expect(attachmentUploadSchema.safeParse(input).success).toBe(false);
  });
});

describe("downloadName", () => {
  it("should keep the words and take the extension from the key", () => {
    expect(downloadName("fatura.html", `${KEY}.pdf`)).toBe("fatura.pdf");
  });

  it("should drop bidirectional controls that reorder the name", () => {
    expect(downloadName("Invoice‮fdp.exe", `${KEY}.pdf`)).toBe(
      "Invoicefdp.pdf",
    );
  });

  it("should name the file when nothing visible is left", () => {
    expect(downloadName("‮.png", `${KEY}.png`)).toBe("arquivo.png");
  });
});

describe("contentDisposition", () => {
  it("should write an ASCII fallback and the exact name encoded as RFC 8187", () => {
    expect(contentDisposition("attachment", `Fatura "Março" (1)'s*.pdf`)).toBe(
      `attachment; filename="Fatura _Mar_o_ _1__s_.pdf"; filename*=UTF-8''Fatura%20%22Mar%C3%A7o%22%20%281%29%27s%2A.pdf`,
    );
  });
});
