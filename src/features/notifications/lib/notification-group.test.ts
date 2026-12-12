import { describe, expect, it } from "vitest";
import { GROUP_EVENT_LIMIT } from "./notification";
import {
  mergeIntoGroup,
  summarizeActorNames,
  type GroupableEntry,
} from "./notification-group";

const MONDAY = new Date("2026-12-07T10:00:00.000Z");
const TUESDAY = new Date("2026-12-08T10:00:00.000Z");

const moved: GroupableEntry = {
  type: "CARD_MOVED",
  actorName: "Ana",
  from: "A fazer",
  to: "Fazendo",
};

const commented: GroupableEntry = { type: "COMMENTED", actorName: "Bruno" };

describe("mergeIntoGroup", () => {
  it("should start a group from a single notification and the new change", () => {
    const merged = mergeIntoGroup(
      { entry: moved, at: MONDAY },
      { entry: commented, at: TUESDAY },
    );

    expect(merged).toEqual({
      type: "COMMENTED",
      actorName: "Bruno",
      group: {
        count: 2,
        actorNames: ["Ana", "Bruno"],
        events: [
          { ...moved, at: "2026-12-07T10:00:00.000Z" },
          { ...commented, at: "2026-12-08T10:00:00.000Z" },
        ],
      },
    });
  });

  it("should not repeat the name of someone who already changed the card", () => {
    const merged = mergeIntoGroup(
      { entry: moved, at: MONDAY },
      { entry: { ...commented, actorName: "Ana" }, at: TUESDAY },
    );

    expect(merged.group?.actorNames).toEqual(["Ana"]);
  });

  it("should add the change to an existing group", () => {
    const group = mergeIntoGroup(
      { entry: moved, at: MONDAY },
      { entry: commented, at: TUESDAY },
    );
    const completed: GroupableEntry = {
      type: "COMPLETION_CHANGED",
      actorName: "Carla",
      completed: true,
    };
    const wednesday = new Date("2026-12-09T10:00:00.000Z");

    const merged = mergeIntoGroup(
      { entry: group, at: TUESDAY },
      { entry: completed, at: wednesday },
    );

    expect(merged).toEqual({
      ...completed,
      group: {
        count: 3,
        actorNames: ["Ana", "Bruno", "Carla"],
        events: [
          { ...moved, at: "2026-12-07T10:00:00.000Z" },
          { ...commented, at: "2026-12-08T10:00:00.000Z" },
          { ...completed, at: "2026-12-09T10:00:00.000Z" },
        ],
      },
    });
  });

  it("should keep only the latest events and still count every change", () => {
    const events = Array.from({ length: GROUP_EVENT_LIMIT }, (_, index) => ({
      ...moved,
      to: `Coluna ${index}`,
      at: MONDAY.toISOString(),
    }));
    const full: GroupableEntry = {
      ...moved,
      group: { count: 25, actorNames: ["Ana"], events },
    };

    const merged = mergeIntoGroup(
      { entry: full, at: MONDAY },
      { entry: commented, at: TUESDAY },
    );

    expect(merged.group?.count).toBe(26);
    expect(merged.group?.events).toEqual([
      ...events.slice(1),
      { ...commented, at: "2026-12-08T10:00:00.000Z" },
    ]);
  });
});

describe("summarizeActorNames", () => {
  it.each([[["Ana"]], [["Ana", "Bruno"]], [["Ana", "Bruno", "Carla"]]])(
    "should name everyone when the group has %j",
    (names) => {
      const summary = summarizeActorNames(names);

      expect(summary).toEqual({ shown: names, others: 0 });
    },
  );

  it.each([
    { names: ["Ana", "Bruno", "Carla", "Davi"], others: 2 },
    { names: ["Ana", "Bruno", "Carla", "Davi", "Eva", "Fábio"], others: 4 },
  ])(
    "should name the first two and count $others others",
    ({ names, others }) => {
      const summary = summarizeActorNames(names);

      expect(summary).toEqual({ shown: ["Ana", "Bruno"], others });
    },
  );
});
