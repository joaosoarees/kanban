import { describe, expect, it } from "vitest";
import { dueReminderFor, parseToday } from "./due-reminders";

const TODAY = "2026-12-06";
const NOW = new Date("2026-12-06T12:00:00Z");

describe("parseToday", () => {
  it("should accept the server's UTC date", () => {
    const today = parseToday("2026-12-06", NOW);

    expect(today).toBe("2026-12-06");
  });

  it.each(["2026-12-05", "2026-12-07"])(
    "should accept %s, one day away from the server's UTC date",
    (value) => {
      const today = parseToday(value, NOW);

      expect(today).toBe(value);
    },
  );

  it.each(["2026-12-04", "2026-12-08", "2026-02-30", "06/12/2026", "", null])(
    "should refuse %s",
    (value) => {
      const today = parseToday(value, NOW);

      expect(today).toBeNull();
    },
  );
});

describe("dueReminderFor", () => {
  it("should remind that the card is due tomorrow when the due date is tomorrow", () => {
    const reminder = dueReminderFor("2026-12-07", TODAY);

    expect(reminder).toEqual({ type: "DUE_TOMORROW" });
  });

  it("should remind that the card is due today when the due date is today", () => {
    const reminder = dueReminderFor(TODAY, TODAY);

    expect(reminder).toEqual({ type: "DUE_TODAY", overdue: false });
  });

  it.each(["2026-12-05", "2026-11-29"])(
    "should remind that the card is overdue when the due date was %s",
    (dueOn) => {
      const reminder = dueReminderFor(dueOn, TODAY);

      expect(reminder).toEqual({ type: "DUE_TODAY", overdue: true });
    },
  );

  it.each(["2026-11-28", "2026-12-08", "2027-01-06"])(
    "should not remind when the due date is %s",
    (dueOn) => {
      const reminder = dueReminderFor(dueOn, TODAY);

      expect(reminder).toBeNull();
    },
  );

  it("should remind about tomorrow across a year boundary", () => {
    const reminder = dueReminderFor("2027-01-01", "2026-12-31");

    expect(reminder).toEqual({ type: "DUE_TOMORROW" });
  });
});
