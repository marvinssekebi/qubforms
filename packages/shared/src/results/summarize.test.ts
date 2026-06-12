import { describe, expect, it } from "vitest";
import { summarizeField } from "./summarize";

describe("slider summary", () => {
  it("produces stat aggregates", () => {
    const r = summarizeField("slider", { min: 0, max: 100 }, [{ number: 10 }, { number: 30 }]);
    expect(r).toMatchObject({ kind: "stat", average: 20, min: 10, max: 30, sum: 40, count: 2 });
  });
});
