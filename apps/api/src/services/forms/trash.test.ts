import { describe, expect, it } from "vitest";
import { trashExpiresAt } from "./trash-util";

describe("trashExpiresAt", () => {
  it("adds 30 days to the deletion time", () => {
    const deleted = new Date("2026-06-01T00:00:00.000Z");
    expect(trashExpiresAt(deleted).toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });
});
