import { describe, expect, it } from "vitest";
import { currentWindow, isDue, previousWindow } from "./schedule";

// Fixed clocks (local time). 2026-06-01 is a Monday.
const monday = new Date(2026, 5, 1, 8, 0, 0); //  Mon Jun 1 2026 08:00
const tuesday = new Date(2026, 5, 2, 8, 0, 0); // Tue Jun 2 2026 08:00
const firstOfMonth = monday; // also the 1st

describe("isDue", () => {
  it("daily is due when not already sent today", () => {
    expect(isDue("daily", tuesday, null)).toBe(true);
    const earlierToday = new Date(2026, 5, 2, 1, 0, 0);
    expect(isDue("daily", tuesday, earlierToday)).toBe(false); // already sent today
    const yesterday = new Date(2026, 5, 1, 8, 0, 0);
    expect(isDue("daily", tuesday, yesterday)).toBe(true);
  });

  it("weekly is due only on Mondays", () => {
    expect(isDue("weekly", monday, null)).toBe(true);
    expect(isDue("weekly", tuesday, null)).toBe(false);
  });

  it("monthly is due only on the 1st", () => {
    expect(isDue("monthly", firstOfMonth, null)).toBe(true);
    expect(isDue("monthly", tuesday, null)).toBe(false);
  });
});

describe("currentWindow", () => {
  it("uses lastSentAt as the start when present", () => {
    const last = new Date(2026, 4, 25, 8, 0, 0);
    const w = currentWindow("weekly", monday, last);
    expect(w.start).toEqual(last);
    expect(w.end).toEqual(monday);
  });

  it("falls back to one interval before now on first send", () => {
    const w = currentWindow("weekly", monday, null);
    expect(w.end).toEqual(monday);
    expect(monday.getTime() - w.start.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("previousWindow", () => {
  it("is the interval immediately preceding the current window", () => {
    const w = previousWindow("weekly", monday, null);
    const cur = currentWindow("weekly", monday, null);
    expect(w.end).toEqual(cur.start);
    expect(cur.start.getTime() - w.start.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
