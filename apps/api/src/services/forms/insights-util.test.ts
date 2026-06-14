import { describe, expect, it } from "vitest";
import { insightsWindow, deltaPct, normalizeSource } from "./insights-util";

describe("insightsWindow", () => {
  const now = new Date("2026-06-30T00:00:00.000Z");
  it("returns null for all-time", () => {
    expect(insightsWindow("all", now)).toBeNull();
  });
  it("computes a 7-day current + previous window", () => {
    const w = insightsWindow("7d", now)!;
    expect(w.from.toISOString()).toBe("2026-06-23T00:00:00.000Z");
    expect(w.prevFrom.toISOString()).toBe("2026-06-16T00:00:00.000Z");
    expect(w.prevTo.toISOString()).toBe("2026-06-23T00:00:00.000Z");
  });
  it("computes a 30-day window", () => {
    const w = insightsWindow("30d", now)!;
    expect(w.from.toISOString()).toBe("2026-05-31T00:00:00.000Z");
  });
});

describe("deltaPct", () => {
  it("returns null with no prior baseline", () => {
    expect(deltaPct(10, 0)).toBeNull();
  });
  it("computes a positive delta", () => {
    expect(deltaPct(110, 100)).toBe(10);
  });
  it("computes a negative delta", () => {
    expect(deltaPct(80, 100)).toBe(-20);
  });
});

describe("normalizeSource", () => {
  it("maps empty/null to Direct", () => {
    expect(normalizeSource(null)).toBe("Direct");
    expect(normalizeSource("")).toBe("Direct");
  });
  it("extracts the host from a URL", () => {
    expect(normalizeSource("https://www.google.com/search?q=x")).toBe("google.com");
  });
  it("falls back to the raw value when not a URL", () => {
    expect(normalizeSource("newsletter")).toBe("newsletter");
  });
});
