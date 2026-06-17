import { describe, expect, it } from "vitest";
import { createThemeSchema } from "@qub/shared";
import { assertOwnedTheme } from "./theme.guard";

const WS = "11111111-1111-1111-1111-111111111111";
const OTHER_WS = "22222222-2222-2222-2222-222222222222";

function row(workspaceId: string | null) {
  return { id: "t1", workspaceId } as { id: string; workspaceId: string | null };
}

describe("assertOwnedTheme", () => {
  it("passes for a theme owned by the workspace", () => {
    expect(() => assertOwnedTheme(row(WS), WS)).not.toThrow();
  });

  it("rejects a missing theme", () => {
    expect(() => assertOwnedTheme(undefined, WS)).toThrow(/not found/i);
  });

  it("rejects a built-in (null workspace) theme", () => {
    expect(() => assertOwnedTheme(row(null), WS)).toThrow(/not found/i);
  });

  it("rejects another workspace's theme", () => {
    expect(() => assertOwnedTheme(row(OTHER_WS), WS)).toThrow(/not found/i);
  });
});

describe("createThemeSchema", () => {
  const valid = {
    name: "My theme",
    colors: {
      question: "#0b0b0c",
      answer: "#4f46e5",
      button: "#4f46e5",
      buttonText: "#ffffff",
      background: "#ffffff",
    },
  };

  it("accepts a valid payload and applies defaults", () => {
    const parsed = createThemeSchema.parse(valid);
    expect(parsed.fontFamily).toBe("Inter");
    expect(parsed.cornerRadius).toBe(8);
    expect(parsed.backgroundImageUrl).toBeNull();
    expect(parsed.appearance.backgroundStyle).toBe("solid");
  });

  it("rejects a bad hex color", () => {
    const bad = { ...valid, colors: { ...valid.colors, button: "blue" } };
    expect(createThemeSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects an out-of-range corner radius", () => {
    expect(createThemeSchema.safeParse({ ...valid, cornerRadius: 99 }).success).toBe(false);
  });

  it("rejects an unknown font", () => {
    expect(createThemeSchema.safeParse({ ...valid, fontFamily: "Comic Sans" }).success).toBe(false);
  });

  it("rejects an unknown appearance option", () => {
    expect(
      createThemeSchema.safeParse({
        ...valid,
        appearance: { backgroundStyle: "rainbow-explosion" },
      }).success,
    ).toBe(false);
  });
});
