import { describe, expect, it } from "vitest";
import { buildFunnel, type FunnelFieldInput } from "./funnel";

const fields: FunnelFieldInput[] = [
  { ref: "q1", title: "Your name", type: "short_text" },
  { ref: "q2", title: "", type: "email" },
  { ref: "intro", title: "Welcome blurb", type: "statement" }, // collectsAnswer === false
  { ref: "q3", title: "Feedback", type: "long_text" },
];

describe("buildFunnel", () => {
  it("drops non-answer fields (statement) from the funnel", () => {
    const steps = buildFunnel(fields, new Map(), new Map());
    expect(steps.map((s) => s.fieldRef)).toEqual(["q1", "q2", "q3"]);
  });

  it("falls back to the type label when the field has no title", () => {
    const steps = buildFunnel(fields, new Map(), new Map());
    expect(steps.find((s) => s.fieldRef === "q2")?.title).toBe("Email");
  });

  it("computes dropOff and dropOffRate from reached − answered", () => {
    const reached = new Map([["q1", 100], ["q2", 80], ["q3", 60]]);
    const answered = new Map([["q1", 95], ["q2", 60], ["q3", 60]]);
    const steps = buildFunnel(fields, reached, answered);
    const q2 = steps.find((s) => s.fieldRef === "q2")!;
    expect(q2.reached).toBe(80);
    expect(q2.answered).toBe(60);
    expect(q2.dropOff).toBe(20);
    expect(q2.dropOffRate).toBe(25); // 20 / 80
  });

  it("never reports negative drop-off and treats missing refs as zero", () => {
    const steps = buildFunnel(fields, new Map(), new Map([["q1", 5]]));
    const q1 = steps.find((s) => s.fieldRef === "q1")!;
    expect(q1.reached).toBe(0);
    expect(q1.answered).toBe(5);
    expect(q1.dropOff).toBe(0); // clamped, not -5
    expect(q1.dropOffRate).toBe(0); // reached === 0 → 0, no divide-by-zero
  });
});
