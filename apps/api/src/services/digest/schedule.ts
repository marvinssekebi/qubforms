import type { DigestCadence } from "@qub/shared";

/** Cadences that actually send (everything except "off"/"inherit"). */
export type ActiveCadence = Exclude<DigestCadence, "off">; // "daily" | "weekly" | "monthly"

export interface DigestWindow {
  start: Date;
  end: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Whether a scope on `cadence` should send on this tick. Calendar-anchored
 * (weekly->Monday, monthly->1st) plus an idempotency guard: never twice in one
 * calendar day. `getDay()` is 0=Sunday..1=Monday; `getDate()` is the day of month.
 */
export function isDue(cadence: ActiveCadence, now: Date, lastSentAt: Date | null): boolean {
  if (lastSentAt && lastSentAt >= startOfDay(now)) return false;
  switch (cadence) {
    case "daily":
      return true;
    case "weekly":
      return now.getDay() === 1;
    case "monthly":
      return now.getDate() === 1;
  }
}

function intervalBefore(cadence: ActiveCadence, ref: Date): Date {
  switch (cadence) {
    case "daily":
      return new Date(ref.getTime() - DAY_MS);
    case "weekly":
      return new Date(ref.getTime() - 7 * DAY_MS);
    case "monthly": {
      const d = new Date(ref);
      d.setMonth(d.getMonth() - 1);
      return d;
    }
  }
}

/** Reporting window for the email body: (start, now]. */
export function currentWindow(
  cadence: ActiveCadence,
  now: Date,
  lastSentAt: Date | null,
): DigestWindow {
  return { start: lastSentAt ?? intervalBefore(cadence, now), end: now };
}

/** The window immediately preceding `currentWindow`, for the trend comparison. */
export function previousWindow(
  cadence: ActiveCadence,
  now: Date,
  lastSentAt: Date | null,
): DigestWindow {
  const cur = currentWindow(cadence, now, lastSentAt);
  const span = cur.end.getTime() - cur.start.getTime();
  return { start: new Date(cur.start.getTime() - span), end: cur.start };
}
