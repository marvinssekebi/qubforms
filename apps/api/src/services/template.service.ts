import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { TemplateSummaryDto } from "@qub/shared";
import { db } from "../db/client";
import { fields, forms, welcomeScreens } from "../db/schema/index";

/**
 * Public template gallery (spec §4.3). Templates are real published forms with
 * `isTemplate = true`; "Use this template" clones one into the user's workspace.
 */
export async function listTemplates(): Promise<TemplateSummaryDto[]> {
  const rows = await db
    .select()
    .from(forms)
    .where(
      and(eq(forms.isTemplate, true), eq(forms.status, "published"), isNull(forms.deletedAt)),
    );
  if (rows.length === 0) return [];

  const ids = rows.map((f) => f.id);
  const [counts, welcomes] = await Promise.all([
    db
      .select({ formId: fields.formId, n: sql<number>`cast(count(*) as int)` })
      .from(fields)
      .where(inArray(fields.formId, ids))
      .groupBy(fields.formId),
    db
      .select({ formId: welcomeScreens.formId, description: welcomeScreens.description })
      .from(welcomeScreens)
      .where(inArray(welcomeScreens.formId, ids)),
  ]);
  const countByForm = new Map(counts.map((c) => [c.formId, c.n]));
  const descByForm = new Map(welcomes.map((w) => [w.formId, w.description]));

  return rows
    .map((f) => ({
      id: f.id,
      slug: f.slug,
      title: f.title,
      category: f.templateCategory ?? "General",
      description: descByForm.get(f.id) ?? null,
      fieldCount: countByForm.get(f.id) ?? 0,
    }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title));
}
