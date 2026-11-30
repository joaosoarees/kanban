import { describe, expect, it } from "bun:test";
import {
  checkChosenAttachment,
  chooseAttachments,
  formatFileSize,
  splitAttachmentName,
  uploadPercent,
} from "@/features/boards/lib/attachment-display";

describe("formatFileSize", () => {
  it.each<[number, string]>([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1 KB"],
    [421_888, "412 KB"],
    [1_048_064, "1 MB"],
    [1_887_437, "1,8 MB"],
    [10 * 1024 * 1024, "10 MB"],
  ])("should format %i bytes as %s", (bytes, expected) => {
    const formatted = formatFileSize(bytes);

    expect(formatted).toBe(expected);
  });
});

describe("splitAttachmentName", () => {
  it("should split a known extension from the stem", () => {
    const parts = splitAttachmentName("relatorio.final.pdf");

    expect(parts).toEqual({ stem: "relatorio.final", extension: ".pdf" });
  });

  it.each(["LEIAME", ".pdf", "script.exe"])(
    "should keep %s whole when it has no known extension",
    (name) => {
      const parts = splitAttachmentName(name);

      expect(parts).toEqual({ stem: name, extension: "" });
    },
  );
});

describe("uploadPercent", () => {
  it("should round the share of bytes sent", () => {
    const percent = uploadPercent(1, 3);

    expect(percent).toBe(33);
  });

  it("should return 0 when the total is unknown", () => {
    const percent = uploadPercent(500, 0);

    expect(percent).toBe(0);
  });

  it("should never pass 100", () => {
    const percent = uploadPercent(12, 10);

    expect(percent).toBe(100);
  });
});

describe("checkChosenAttachment", () => {
  it("should accept an allowed file under the limit", () => {
    const chosen = checkChosenAttachment("proposta.pdf", 2_000);

    expect(chosen).toEqual({ status: "accepted", name: "proposta.pdf" });
  });

  it("should shorten a long name and keep its extension", () => {
    const chosen = checkChosenAttachment(`${"a".repeat(250)}.png`, 10);

    expect(chosen).toEqual({
      status: "accepted",
      name: `${"a".repeat(98)}…${"a".repeat(97)}.png`,
    });
  });

  it("should refuse a file over 10 MB with its size", () => {
    const chosen = checkChosenAttachment("video-demo.mp4", 48 * 1024 * 1024);

    expect(chosen).toEqual({
      status: "refused",
      message: "“video-demo.mp4” tem 48 MB. O limite é 10 MB.",
    });
  });

  it("should say more than 10 MB when the size rounds to the limit", () => {
    const chosen = checkChosenAttachment("video-demo.mp4", 10_490_000);

    expect(chosen).toEqual({
      status: "refused",
      message: "“video-demo.mp4” tem mais de 10 MB. O limite é 10 MB.",
    });
  });

  it("should refuse an empty file", () => {
    const chosen = checkChosenAttachment("notas.txt", 0);

    expect(chosen).toEqual({
      status: "refused",
      message: "“notas.txt” está vazio.",
    });
  });

  it("should refuse a type that is not accepted", () => {
    const chosen = checkChosenAttachment("instalador.exe", 100);

    expect(chosen).toEqual({
      status: "refused",
      message:
        "“instalador.exe” não é aceito. Envie imagens, PDF, Office, texto ou ZIP.",
    });
  });

  it("should refuse a name with a control character", () => {
    const chosen = checkChosenAttachment("a\u0007b.pdf", 100);

    expect(chosen).toEqual({
      status: "refused",
      message: "“a\u0007b.pdf”: Remova os caracteres inválidos.",
    });
  });
});

describe("chooseAttachments", () => {
  it("should accept every allowed file when there is room", () => {
    const chosen = chooseAttachments(
      [
        { name: "a.pdf", size: 10 },
        { name: "b.png", size: 20 },
      ],
      5,
    );

    expect(chosen).toEqual({
      accepted: [
        { index: 0, name: "a.pdf" },
        { index: 1, name: "b.png" },
      ],
      message: null,
    });
  });

  it("should keep the allowed files and explain the refused one", () => {
    const chosen = chooseAttachments(
      [
        { name: "a.exe", size: 10 },
        { name: "b.png", size: 20 },
      ],
      5,
    );

    expect(chosen).toEqual({
      accepted: [{ index: 1, name: "b.png" }],
      message:
        "“a.exe” não é aceito. Envie imagens, PDF, Office, texto ou ZIP.",
    });
  });

  it("should count the other refused files after the first", () => {
    const chosen = chooseAttachments(
      [
        { name: "a.exe", size: 10 },
        { name: "b.txt", size: 0 },
        { name: "c.txt", size: 0 },
      ],
      5,
    );

    expect(chosen.message).toBe(
      "“a.exe” não é aceito. Envie imagens, PDF, Office, texto ou ZIP. Outros 2 arquivos também foram recusados.",
    );
  });

  it("should leave out the files past the free slots", () => {
    const chosen = chooseAttachments(
      [
        { name: "a.pdf", size: 10 },
        { name: "b.pdf", size: 10 },
        { name: "c.pdf", size: 10 },
      ],
      1,
    );

    expect(chosen).toEqual({
      accepted: [{ index: 0, name: "a.pdf" }],
      message:
        "O card só tinha espaço para mais 1 anexo; 2 arquivos ficaram de fora.",
    });
  });

  it("should give the limit message when no slot is free", () => {
    const chosen = chooseAttachments(
      [
        { name: "a.pdf", size: 10 },
        { name: "b.pdf", size: 10 },
      ],
      0,
    );

    expect(chosen).toEqual({
      accepted: [],
      message: "O card já tem 20 anexos.",
    });
  });
});
