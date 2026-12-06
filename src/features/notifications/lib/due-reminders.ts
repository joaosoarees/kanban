import * as z from "zod";
import { addDays } from "@/features/boards/lib/card-due";

export const OVERDUE_REMINDER_DAYS = 7;

export type DueReminder =
  { type: "DUE_TOMORROW" } | { type: "DUE_TODAY"; overdue: boolean };

const isoDate = z.iso.date();

export function parseToday(value: unknown, now: Date): string | null {
  const parsed = isoDate.safeParse(value);
  if (!parsed.success) {
    return null;
  }
  const serverDay = now.toISOString().slice(0, 10);
  const today = parsed.data;
  return today >= addDays(serverDay, -1) && today <= addDays(serverDay, 1)
    ? today
    : null;
}

export function dueReminderFor(
  dueOn: string,
  today: string,
): DueReminder | null {
  if (dueOn === addDays(today, 1)) {
    return { type: "DUE_TOMORROW" };
  }
  if (dueOn <= today && dueOn >= addDays(today, -OVERDUE_REMINDER_DAYS)) {
    return { type: "DUE_TODAY", overdue: dueOn < today };
  }
  return null;
}
