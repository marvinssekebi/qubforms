import { describe, expect, it } from "vitest";
import { answerToText } from "./recall";

describe("answerToText", () => {
  it("renders time", () => {
    expect(answerToText({ time: "14:30" })).toBe("14:30");
  });
  it("renders a full address, omitting empty parts", () => {
    expect(
      answerToText({
        address: { line1: "1 Main St", line2: "", city: "Austin", state: "TX", postalCode: "78701", country: "US" },
      }),
    ).toBe("1 Main St, Austin, TX 78701, US");
  });
});
