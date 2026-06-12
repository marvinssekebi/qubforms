import { describe, expect, it } from "vitest";
import { contrastRatio, wcagLevel } from "./color";

describe("contrastRatio", () => {
  it("is 21 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });
  it("is 1 for identical colors", () => {
    expect(contrastRatio("#4f46e5", "#4f46e5")).toBeCloseTo(1, 5);
  });
  it("is symmetric (order-independent)", () => {
    expect(contrastRatio("#123456", "#abcdef")).toBeCloseTo(
      contrastRatio("#abcdef", "#123456"),
      5,
    );
  });
  it("tolerates shorthand and missing hash", () => {
    expect(contrastRatio("#fff", "000")).toBeCloseTo(21, 1);
  });
});

describe("wcagLevel", () => {
  it("AAA at or above 7", () => expect(wcagLevel(7)).toBe("AAA"));
  it("AA at or above 4.5 but below 7", () => expect(wcagLevel(4.5)).toBe("AA"));
  it("fail below 4.5", () => expect(wcagLevel(3)).toBe("fail"));
});
