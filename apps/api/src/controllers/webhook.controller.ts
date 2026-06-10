import type { Request, Response } from "express";
import * as webhookService from "../services/integrations/webhook.service";

const uid = (req: Request) => req.auth!.userId;
const fid = (req: Request) => String(req.params.formId);

export async function listWebhooks(req: Request, res: Response) {
  res.json({ webhooks: await webhookService.listWebhooks(uid(req), fid(req)) });
}
export async function createWebhook(req: Request, res: Response) {
  res.status(201).json(await webhookService.createWebhook(uid(req), fid(req), req.body));
}
export async function updateWebhook(req: Request, res: Response) {
  res.json(
    await webhookService.updateWebhook(uid(req), fid(req), String(req.params.webhookId), req.body),
  );
}
export async function deleteWebhook(req: Request, res: Response) {
  await webhookService.deleteWebhook(uid(req), fid(req), String(req.params.webhookId));
  res.status(204).end();
}
export async function testWebhook(req: Request, res: Response) {
  res.json(await webhookService.testWebhook(uid(req), fid(req), String(req.params.webhookId)));
}
export async function listDeliveries(req: Request, res: Response) {
  res.json({
    deliveries: await webhookService.listDeliveries(uid(req), fid(req), String(req.params.webhookId)),
  });
}
export async function retryDelivery(req: Request, res: Response) {
  res.json(
    await webhookService.retryDelivery(uid(req), fid(req), String(req.params.deliveryId)),
  );
}
