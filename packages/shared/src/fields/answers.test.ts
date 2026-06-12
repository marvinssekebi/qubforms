import { describe, expect, it } from "vitest";
import { validateAnswer } from "./answers";

describe("slider validation", () => {
  const props = { min: 0, max: 100, step: 5 };
  it("accepts an in-range on-step value", () => {
    expect(validateAnswer("slider", props, true, { number: 25 }).ok).toBe(true);
  });
  it("rejects out of range", () => {
    expect(validateAnswer("slider", props, true, { number: 150 }).ok).toBe(false);
  });
  it("rejects off-step", () => {
    expect(validateAnswer("slider", props, true, { number: 23 }).ok).toBe(false);
  });
});

describe("time validation", () => {
  it("accepts HH:mm", () => expect(validateAnswer("time", {}, true, { time: "09:05" }).ok).toBe(true));
  it("accepts 23:59", () => expect(validateAnswer("time", {}, true, { time: "23:59" }).ok).toBe(true));
  it("rejects 24:00", () => expect(validateAnswer("time", {}, true, { time: "24:00" }).ok).toBe(false));
  it("rejects nonsense", () => expect(validateAnswer("time", {}, true, { time: "9am" }).ok).toBe(false));
});

describe("currency validation", () => {
  const props = { currency: "USD", decimals: 2 as const, min: 0, max: 1000 };
  it("accepts a 2-decimal amount", () => expect(validateAnswer("currency", props, true, { number: 12.5 }).ok).toBe(true));
  it("rejects too many decimals", () => expect(validateAnswer("currency", { ...props, decimals: 0 as const }, true, { number: 12.5 }).ok).toBe(false));
  it("rejects above max", () => expect(validateAnswer("currency", props, true, { number: 5000 }).ok).toBe(false));
  it("rejects negative", () => expect(validateAnswer("currency", props, true, { number: -1 }).ok).toBe(false));
});

describe("address validation", () => {
  const full = { line1: "1 Main St", city: "Austin", state: "TX", postalCode: "78701", country: "US" };
  it("accepts a full address", () => expect(validateAnswer("address", {}, true, { address: full }).ok).toBe(true));
  it("rejects a missing city", () => expect(validateAnswer("address", {}, true, { address: { ...full, city: "" } }).ok).toBe(false));
  it("rejects an unknown country", () => expect(validateAnswer("address", {}, true, { address: { ...full, country: "ZZ" } }).ok).toBe(false));
});

describe("signature validation", () => {
  it("accepts an upload ref", () => expect(validateAnswer("signature", {}, true, { fileUrl: "/u/x.png", fileName: "sig.png", sizeBytes: 100 }).ok).toBe(true));
  it("rejects when empty+required", () => expect(validateAnswer("signature", {}, true, null).ok).toBe(false));
});
