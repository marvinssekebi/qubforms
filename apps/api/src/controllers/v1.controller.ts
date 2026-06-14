import { and, eq, isNull } from "drizzle-orm";
import type { Request, Response } from "express";
import { responsesQuerySchema } from "@qub/shared";
import { db } from "../db/client";
import { forms } from "../db/schema/index";
import { listForms } from "../services/forms/form.service";
import { listResponsesCore } from "../services/results.service";
import { notFound } from "../http/errors";

/** GET /api/v1/forms — forms in the API key's workspace. */
export async function listFormsV1(req: Request, res: Response) {
  const result = await listForms(req.apiWorkspaceId!);
  res.json({ forms: result });
}

/** GET /api/v1/forms/:formId/responses — cursor-paged responses. */
export async function listResponsesV1(req: Request, res: Response) {
  const formId = String(req.params.formId);
  const form = await db.query.forms.findFirst({
    where: and(
      eq(forms.id, formId),
      eq(forms.workspaceId, req.apiWorkspaceId!),
      isNull(forms.deletedAt),
    ),
  });
  if (!form) throw notFound("Form not found.");
  const query = responsesQuerySchema.parse(req.query);
  res.json(await listResponsesCore(formId, query));
}
