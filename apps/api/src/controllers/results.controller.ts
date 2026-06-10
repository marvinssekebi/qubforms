import type { Request, Response } from "express";
import { responsesQuerySchema } from "@qub/shared";
import * as results from "../services/results.service";
import { getQuery } from "../http/validate";

const uid = (req: Request) => req.auth!.userId;
const fid = (req: Request) => String(req.params.formId);

export async function getInsights(req: Request, res: Response) {
  res.json(await results.getInsights(uid(req), fid(req)));
}

export async function getSummary(req: Request, res: Response) {
  res.json(await results.getSummary(uid(req), fid(req)));
}

export async function listResponses(req: Request, res: Response) {
  const query = getQuery<typeof responsesQuerySchema>(req);
  res.json(await results.listResponses(uid(req), fid(req), query));
}

export async function getResponse(req: Request, res: Response) {
  res.json(await results.getResponseDetail(uid(req), fid(req), String(req.params.responseId)));
}

export async function deleteResponse(req: Request, res: Response) {
  await results.deleteResponse(uid(req), fid(req), String(req.params.responseId));
  res.status(204).end();
}

export async function exportCsv(req: Request, res: Response) {
  const iterator = results.streamResponsesCsv(uid(req), fid(req));
  // Pull the first chunk first so an auth/not-found error surfaces as JSON
  // before we commit CSV response headers.
  const first = await iterator.next();
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="responses-${fid(req)}.csv"`);
  if (!first.done) res.write(first.value);
  for await (const line of iterator) res.write(line);
  res.end();
}
