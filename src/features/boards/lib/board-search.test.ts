import { describe, expect, it } from "vitest";
import { boardSearchWords, escapeLikePattern } from "./board-search";

describe("boardSearchWords", () => {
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
