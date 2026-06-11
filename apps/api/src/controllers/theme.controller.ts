import type { Request, Response } from "express";
import * as themeService from "../services/theme.service";

export async function createTheme(req: Request, res: Response) {
  const theme = await themeService.createTheme(req.workspace!.id, req.body);
  res.status(201).json(theme);
}

export async function updateTheme(req: Request, res: Response) {
  const theme = await themeService.updateTheme(
    req.workspace!.id,
    String(req.params.themeId),
    req.body,
  );
  res.json(theme);
}

export async function deleteTheme(req: Request, res: Response) {
  await themeService.deleteTheme(req.workspace!.id, String(req.params.themeId));
  res.status(204).end();
}
