import { Router, type Router as ExpressRouter } from "express";
import { z } from "zod";
import {
  createFieldSchema,
  createHiddenFieldSchema,
  createLogicRuleSchema,
  createVariableSchema,
  createWebhookSchema,
  endingScreenSchema,
  reorderFieldSchema,
  updateFieldSchema,
  updateFormSchema,
  updateLogicRuleSchema,
  updateVariableSchema,
  updateWebhookSchema,
  responsesQuerySchema,
  welcomeScreenSchema,
} from "@qub/shared";
import * as forms from "../controllers/forms.controller";
import * as fields from "../controllers/fields.controller";
import * as logic from "../controllers/logic.controller";
import * as results from "../controllers/results.controller";
import * as webhooks from "../controllers/webhook.controller";
import { requireAuth } from "../middleware/auth";
import { validate } from "../http/validate";
import { asyncHandler } from "../http/async-handler";

export const formsRouter: ExpressRouter = Router();

const formParams = z.object({ formId: z.string().uuid() });
const fieldParams = formParams.extend({ fieldId: z.string().uuid() });
const endingParams = formParams.extend({ endingId: z.string().uuid() });
const ruleParams = formParams.extend({ ruleId: z.string().uuid() });
const variableParams = formParams.extend({ variableId: z.string().uuid() });
const responseParams = formParams.extend({ responseId: z.string().uuid() });
const hiddenParams = formParams.extend({ hiddenFieldId: z.string().uuid() });
const webhookParams = formParams.extend({ webhookId: z.string().uuid() });
const deliveryParams = formParams.extend({ deliveryId: z.string().uuid() });

formsRouter.use(requireAuth);

// Form lifecycle
formsRouter.get("/:formId", validate({ params: formParams }), asyncHandler(forms.getForm));
formsRouter.patch(
  "/:formId",
  validate({ params: formParams, body: updateFormSchema }),
  asyncHandler(forms.updateForm),
);
formsRouter.delete("/:formId", validate({ params: formParams }), asyncHandler(forms.deleteForm));
formsRouter.post("/:formId/restore", validate({ params: formParams }), asyncHandler(forms.restoreForm));
formsRouter.delete(
  "/:formId/permanent",
  validate({ params: formParams }),
  asyncHandler(forms.purgeForm),
);
formsRouter.post("/:formId/duplicate", validate({ params: formParams }), asyncHandler(forms.duplicateForm));
formsRouter.post("/:formId/publish", validate({ params: formParams }), asyncHandler(forms.publishForm));
formsRouter.post("/:formId/close", validate({ params: formParams }), asyncHandler(forms.closeForm));

// Fields
formsRouter.post(
  "/:formId/fields",
  validate({ params: formParams, body: createFieldSchema }),
  asyncHandler(fields.createField),
);
formsRouter.patch(
  "/:formId/fields/:fieldId",
  validate({ params: fieldParams, body: updateFieldSchema }),
  asyncHandler(fields.updateField),
);
formsRouter.delete(
  "/:formId/fields/:fieldId",
  validate({ params: fieldParams }),
  asyncHandler(fields.deleteField),
);
formsRouter.post(
  "/:formId/fields/:fieldId/duplicate",
  validate({ params: fieldParams }),
  asyncHandler(fields.duplicateField),
);
formsRouter.patch(
  "/:formId/fields/:fieldId/position",
  validate({ params: fieldParams, body: reorderFieldSchema }),
  asyncHandler(fields.reorderField),
);

// Welcome screen
formsRouter.put(
  "/:formId/welcome-screen",
  validate({ params: formParams, body: welcomeScreenSchema }),
  asyncHandler(fields.upsertWelcome),
);
formsRouter.delete(
  "/:formId/welcome-screen",
  validate({ params: formParams }),
  asyncHandler(fields.deleteWelcome),
);

// Endings
formsRouter.post(
  "/:formId/endings",
  validate({ params: formParams, body: endingScreenSchema }),
  asyncHandler(fields.createEnding),
);
formsRouter.patch(
  "/:formId/endings/:endingId",
  validate({ params: endingParams, body: endingScreenSchema }),
  asyncHandler(fields.updateEnding),
);
formsRouter.delete(
  "/:formId/endings/:endingId",
  validate({ params: endingParams }),
  asyncHandler(fields.deleteEnding),
);

// Logic rules
formsRouter.get("/:formId/logic", validate({ params: formParams }), asyncHandler(logic.listLogic));
formsRouter.post(
  "/:formId/logic",
  validate({ params: formParams, body: createLogicRuleSchema }),
  asyncHandler(logic.createLogicRule),
);
formsRouter.patch(
  "/:formId/logic/:ruleId",
  validate({ params: ruleParams, body: updateLogicRuleSchema }),
  asyncHandler(logic.updateLogicRule),
);
formsRouter.delete(
  "/:formId/logic/:ruleId",
  validate({ params: ruleParams }),
  asyncHandler(logic.deleteLogicRule),
);

// Variables
formsRouter.get(
  "/:formId/variables",
  validate({ params: formParams }),
  asyncHandler(logic.listVariables),
);
formsRouter.post(
  "/:formId/variables",
  validate({ params: formParams, body: createVariableSchema }),
  asyncHandler(logic.createVariable),
);
formsRouter.patch(
  "/:formId/variables/:variableId",
  validate({ params: variableParams, body: updateVariableSchema }),
  asyncHandler(logic.updateVariable),
);
formsRouter.delete(
  "/:formId/variables/:variableId",
  validate({ params: variableParams }),
  asyncHandler(logic.deleteVariable),
);

// Results
formsRouter.get(
  "/:formId/insights",
  validate({ params: formParams }),
  asyncHandler(results.getInsights),
);
formsRouter.get(
  "/:formId/summary",
  validate({ params: formParams }),
  asyncHandler(results.getSummary),
);
formsRouter.get(
  "/:formId/export.csv",
  validate({ params: formParams }),
  asyncHandler(results.exportCsv),
);
formsRouter.get(
  "/:formId/responses",
  validate({ params: formParams, query: responsesQuerySchema }),
  asyncHandler(results.listResponses),
);
formsRouter.get(
  "/:formId/responses/:responseId",
  validate({ params: responseParams }),
  asyncHandler(results.getResponse),
);
formsRouter.delete(
  "/:formId/responses/:responseId",
  validate({ params: responseParams }),
  asyncHandler(results.deleteResponse),
);

// Hidden fields
formsRouter.post(
  "/:formId/hidden-fields",
  validate({ params: formParams, body: createHiddenFieldSchema }),
  asyncHandler(logic.createHiddenField),
);
formsRouter.delete(
  "/:formId/hidden-fields/:hiddenFieldId",
  validate({ params: hiddenParams }),
  asyncHandler(logic.deleteHiddenField),
);

// Webhooks
formsRouter.get(
  "/:formId/webhooks",
  validate({ params: formParams }),
  asyncHandler(webhooks.listWebhooks),
);
formsRouter.post(
  "/:formId/webhooks",
  validate({ params: formParams, body: createWebhookSchema }),
  asyncHandler(webhooks.createWebhook),
);
formsRouter.patch(
  "/:formId/webhooks/:webhookId",
  validate({ params: webhookParams, body: updateWebhookSchema }),
  asyncHandler(webhooks.updateWebhook),
);
formsRouter.delete(
  "/:formId/webhooks/:webhookId",
  validate({ params: webhookParams }),
  asyncHandler(webhooks.deleteWebhook),
);
formsRouter.post(
  "/:formId/webhooks/:webhookId/test",
  validate({ params: webhookParams }),
  asyncHandler(webhooks.testWebhook),
);
formsRouter.get(
  "/:formId/webhooks/:webhookId/deliveries",
  validate({ params: webhookParams }),
  asyncHandler(webhooks.listDeliveries),
);
formsRouter.post(
  "/:formId/deliveries/:deliveryId/retry",
  validate({ params: deliveryParams }),
  asyncHandler(webhooks.retryDelivery),
);
