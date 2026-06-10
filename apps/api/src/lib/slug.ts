import { customAlphabet } from "nanoid";

const base = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const suffix = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 6);

/** A short random suffix keeps slugs unique without a DB round-trip loop. */
export const slugify = (input: string, withSuffix = true) => {
  const root = base(input) || "untitled";
  return withSuffix ? `${root}-${suffix()}` : root;
};

/** Public-form ref / short ids used by fields & logic. */
export const shortRef = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyz",
  10,
);
