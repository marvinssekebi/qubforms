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
