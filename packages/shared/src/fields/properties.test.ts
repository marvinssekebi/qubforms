import { describe, expect, it } from "vitest";
import { defaultProperties } from "./properties";

describe("slider defaults", () => {
  it("defaults to 0..100 step 1", () => {
    const p = defaultProperties("slider");
    expect(p).toMatchObject({ min: 0, max: 100, step: 1 });
  });
});
