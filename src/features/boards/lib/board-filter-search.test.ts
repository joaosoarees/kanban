import { describe, expect, it } from "vitest";
import {
  addFoundCards,
  filterKey,
  isCardVisible,
  matchesFilter,
  NO_FILTER,
  takeFilterSnapshot,
  type FilterableCard,
} from "./board-filter";

const TODAY = "2026-11-26";

function titled(
  id: string,
  title: string,
  labelIds: string[] = [],
): FilterableCard {
  return {
    id,
    title,
    assigneeId: null,
    labelIds,
    dueOn: null,
    completed: false,
  };
}

describe("filterKey with search words", () => {
  it("should change with the search words", () => {
    const key = filterKey(NO_FILTER, TODAY, ["pix"]);

    expect(key).not.toBe(filterKey(NO_FILTER, TODAY, []));
  });

  it("should ignore the order of the search words", () => {
    const key = filterKey(NO_FILTER, TODAY, ["pix", "boleto"]);

    expect(key).toBe(filterKey(NO_FILTER, TODAY, ["boleto", "pix"]));
  });
});

describe("matchesFilter by title", () => {
  const meeting = titled("1", "Reunião de planejamento do Q3");

  it.each([
    { words: ["reuniao"] },
    { words: ["q3", "planejamento"] },
    { words: ["ejamen"] },
  ])("should match a title that has every word: $words", ({ words }) => {
    const matches = matchesFilter(meeting, NO_FILTER, TODAY, words);

    expect(matches).toBe(true);
  });

  it("should not match a title that lacks one of the words", () => {
    const matches = matchesFilter(meeting, NO_FILTER, TODAY, ["reuniao", "q4"]);

    expect(matches).toBe(false);
  });

  it("should require the words and the other filters together", () => {
    const matches = matchesFilter(
      meeting,
      { labelIds: ["bug"], assignee: null, due: null },
      TODAY,
      ["reuniao"],
    );

    expect(matches).toBe(false);
  });
});

describe("isCardVisible with search words", () => {
  const words = ["pix"];
  const snapshot = takeFilterSnapshot(
    [titled("1", "Pagar com Pix"), titled("2", "Boleto")],
    NO_FILTER,
    TODAY,
    words,
    [],
  );

  it("should keep a card whose title stopped matching", () => {
    const visible = isCardVisible(
      titled("1", "Pagar com cartão"),
      NO_FILTER,
      snapshot,
      TODAY,
      words,
    );

    expect(visible).toBe(true);
  });

  it("should show a new card whose title matches", () => {
    const visible = isCardVisible(
      titled("3", "Estorno do PIX"),
      NO_FILTER,
      snapshot,
      TODAY,
      words,
    );

    expect(visible).toBe(true);
  });

  it("should hide a card whose title does not match", () => {
    const visible = isCardVisible(
      titled("2", "Boleto"),
      NO_FILTER,
      snapshot,
      TODAY,
      words,
    );

    expect(visible).toBe(false);
  });
});

describe("addFoundCards", () => {
  const filter = { labelIds: ["bug"], assignee: null, due: null };
  const words = ["pix"];
  const cards = [
    titled("1", "Erro no checkout", ["bug"]),
    titled("2", "Tela de pagamento", ["ux"]),
  ];
  const snapshot = takeFilterSnapshot(cards, filter, TODAY, words, []);

  it("should show a found card that passes the other filters", () => {
    const found = addFoundCards(snapshot, cards, filter, TODAY, ["1"]);

    expect([...found.shown]).toEqual(["1"]);
  });

  it("should leave out a found card that fails the other filters", () => {
    const found = addFoundCards(snapshot, cards, filter, TODAY, ["2"]);

    expect([...found.shown]).toEqual([]);
  });

  it("should leave out an id that is not on the board", () => {
    const found = addFoundCards(snapshot, cards, filter, TODAY, ["9"]);

    expect([...found.shown]).toEqual([]);
  });

  it("should keep the snapshot key", () => {
    const found = addFoundCards(snapshot, cards, filter, TODAY, ["1"]);

    expect(found.key).toBe(snapshot.key);
  });
});

describe("takeFilterSnapshot with found cards", () => {
  it("should keep the cards already found by description when the filters change", () => {
    const cards = [
      titled("1", "Erro no checkout", ["bug"]),
      titled("2", "Estorno do Pix", ["ux"]),
    ];

    const snapshot = takeFilterSnapshot(
      cards,
      { labelIds: ["bug"], assignee: null, due: null },
      TODAY,
      ["pix"],
      ["1", "2"],
    );

    expect([...snapshot.shown]).toEqual(["1"]);
  });
});
