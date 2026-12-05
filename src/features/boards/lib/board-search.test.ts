import { describe, expect, it } from "vitest";
import {
  boardSearchQuerySchema,
  boardSearchWords,
  escapeLikePattern,
} from "./board-search";

describe("boardSearchQuerySchema", () => {
  it("should accept trimmed text with at least one word", () => {
    const query = boardSearchQuerySchema.safeParse("  pix ");

    expect(query.data).toBe("pix");
  });

  it.each(["ab\u0000", "́́", " a", "a".repeat(101)])(
    "should reject the search text %j",
    (text) => {
      const query = boardSearchQuerySchema.safeParse(text);

      expect(query.success).toBe(false);
    },
  );
});

describe("boardSearchWords", () => {
  it("should keep composed characters that have no accent", () => {
    const words = boardSearchWords("회의 준비");

    expect(words).toEqual(["회의", "준비"]);
  });

  it("should drop the dot that lowercasing adds to a dotted capital I", () => {
    const words = boardSearchWords("İSTANBUL");

    expect(words).toEqual(["istanbul"]);
  });

  it("should split the text into lowercase words without accents", () => {
    const words = boardSearchWords("  Reunião   de PLANEJAMENTO ");

    expect(words).toEqual(["reuniao", "de", "planejamento"]);
  });

  it("should drop repeated words after normalizing them", () => {
    const words = boardSearchWords("Ação acao AÇÃO pix");

    expect(words).toEqual(["acao", "pix"]);
  });

  it.each(["", "   ", "\t\n"])(
    "should return no words for blank text: %j",
    (text) => {
      const words = boardSearchWords(text);

      expect(words).toEqual([]);
    },
  );
});

describe("escapeLikePattern", () => {
  it.each([
    { word: "50%", expected: "50\\%" },
    { word: "snake_case", expected: "snake\\_case" },
    { word: "c:\\temp", expected: "c:\\\\temp" },
    { word: "pix", expected: "pix" },
  ])("should escape $word as $expected", ({ word, expected }) => {
    const pattern = escapeLikePattern(word);

    expect(pattern).toBe(expected);
  });
});
