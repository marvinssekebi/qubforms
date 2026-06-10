import type { Request, Response } from "express";
import * as logicService from "../services/forms/logic.service";

const uid = (req: Request) => req.auth!.userId;
const fid = (req: Request) => String(req.params.formId);

/* ------------------------------ Logic rules ------------------------------ */

export async function listLogic(req: Request, res: Response) {
  res.json({ logic: await logicService.listLogic(uid(req), fid(req)) });
}
export async function createLogicRule(req: Request, res: Response) {
  res.status(201).json(await logicService.createLogicRule(uid(req), fid(req), req.body));
}
export async function updateLogicRule(req: Request, res: Response) {
  res.json(
    await logicService.updateLogicRule(uid(req), fid(req), String(req.params.ruleId), req.body),
  );
}
export async function deleteLogicRule(req: Request, res: Response) {
  await logicService.deleteLogicRule(uid(req), fid(req), String(req.params.ruleId));
  res.status(204).end();
}

/* ------------------------------- Variables ------------------------------- */

export async function listVariables(req: Request, res: Response) {
  res.json({ variables: await logicService.listVariables(uid(req), fid(req)) });
}
export async function createVariable(req: Request, res: Response) {
  res.status(201).json(await logicService.createVariable(uid(req), fid(req), req.body));
}
export async function updateVariable(req: Request, res: Response) {
  res.json(
    await logicService.updateVariable(uid(req), fid(req), String(req.params.variableId), req.body),
  );
}
export async function deleteVariable(req: Request, res: Response) {
  await logicService.deleteVariable(uid(req), fid(req), String(req.params.variableId));
  res.status(204).end();
}

/* ----------------------------- Hidden fields ----------------------------- */

export async function createHiddenField(req: Request, res: Response) {
  res.status(201).json(await logicService.createHiddenField(uid(req), fid(req), req.body));
}
export async function deleteHiddenField(req: Request, res: Response) {
  await logicService.deleteHiddenField(uid(req), fid(req), String(req.params.hiddenFieldId));
  res.status(204).end();
}
