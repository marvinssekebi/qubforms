import { eq } from "drizzle-orm";
import type { FieldType } from "@qub/shared";
import { isProd } from "../env";
import { db, pool } from "./client";
import { forms, users } from "./schema/index";
import { signup } from "../services/auth.service";
import { ensureBuiltinThemes } from "../services/theme.service";
import { createForm, publishForm } from "../services/forms/form.service";
import { createField, updateField, upsertWelcomeScreen } from "../services/forms/field.service";
import { logger } from "../lib/logger";

/**
 * Seed inserts real data through the same services the app uses (spec §2) —
 * no raw fixtures. Seeds built-in themes, a demo account, and a sample form.
 */
const DEMO_EMAIL = "demo@qubforms.test";
const DEMO_PASSWORD = "QubForms123";

async function main() {
  // Seeds write fixed demo credentials; never run them against a production DB
  // unless explicitly forced (e.g. a one-off bootstrap).
  if (isProd && process.env.ALLOW_PROD_SEED !== "true") {
    logger.error(
      "Refusing to seed: NODE_ENV=production. Set ALLOW_PROD_SEED=true to override.",
    );
    await pool.end();
    process.exit(1);
  }

  await ensureBuiltinThemes();

  const existing = await db.query.users.findFirst({
    where: eq(users.email, DEMO_EMAIL),
  });
  if (existing) {
    logger.info(`Demo account already exists: ${DEMO_EMAIL}`);
    await pool.end();
    return;
  }

  const { auth } = await signup(
    {
      name: "Demo Creator",
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      workspaceName: "Demo Workspace",
    },
    { userAgent: "seed-script", ip: "127.0.0.1" },
  );
  logger.info(`✅ Seeded demo account: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);

  const workspaceId = auth.workspaces[0]!.id;
  const userId = auth.user.id;
  const form = await createForm(workspaceId, userId, { title: "Customer feedback" });

  const name = await createField(userId, form.id, { type: "short_text" });
  await updateField(userId, form.id, name.id, {
    title: "What's your name?",
    required: true,
  });
  const rating = await createField(userId, form.id, { type: "rating" });
  await updateField(userId, form.id, rating.id, {
    title: "How would you rate your experience?",
  });
  const comments = await createField(userId, form.id, { type: "long_text" });
  await updateField(userId, form.id, comments.id, {
    title: "Anything else you'd like us to know?",
  });
  logger.info(`✅ Seeded sample form: ${form.title} (3 fields)`);

  await seedTemplates(workspaceId, userId);

  await pool.end();
}

/** Built-in template forms (spec §4.3) — published, flagged `isTemplate`. */
interface TemplateSpec {
  title: string;
  category: string;
  welcome: string;
  fields: { type: FieldType; title: string; required?: boolean }[];
}

const TEMPLATES: TemplateSpec[] = [
  {
    title: "Customer Satisfaction Survey",
    category: "Feedback",
    welcome: "Help us improve — it only takes a minute.",
    fields: [
      { type: "nps", title: "How likely are you to recommend us to a friend?" },
      { type: "opinion_scale", title: "How satisfied are you overall?" },
      { type: "long_text", title: "What could we do better?" },
    ],
  },
  {
    title: "Event Registration",
    category: "Events",
    welcome: "Reserve your spot at our next event.",
    fields: [
      { type: "short_text", title: "Your full name", required: true },
      { type: "email", title: "Email address", required: true },
      { type: "multiple_choice", title: "Which session will you attend?" },
      { type: "yes_no", title: "Do you have any dietary restrictions?" },
    ],
  },
  {
    title: "Job Application",
    category: "HR",
    welcome: "We're excited you're applying. Tell us about yourself.",
    fields: [
      { type: "short_text", title: "Full name", required: true },
      { type: "email", title: "Email", required: true },
      { type: "phone", title: "Phone number" },
      { type: "website", title: "Portfolio or LinkedIn URL" },
      { type: "long_text", title: "Why do you want to work with us?" },
    ],
  },
  {
    title: "Contact Us",
    category: "General",
    welcome: "Got a question? Drop us a line.",
    fields: [
      { type: "short_text", title: "Your name", required: true },
      { type: "email", title: "Email", required: true },
      { type: "long_text", title: "How can we help?", required: true },
    ],
  },
  {
    title: "Lead Capture",
    category: "Sales",
    welcome: "Tell us a bit about you and we'll be in touch.",
    fields: [
      { type: "short_text", title: "Your name", required: true },
      { type: "email", title: "Work email", required: true },
      { type: "short_text", title: "Company", required: true },
      { type: "dropdown", title: "Company size" },
      { type: "long_text", title: "What are you looking for?" },
    ],
  },
  {
    title: "Order Form",
    category: "Commerce",
    welcome: "Place your order in a few quick steps.",
    fields: [
      { type: "multiple_choice", title: "Which product?", required: true },
      { type: "number", title: "Quantity", required: true },
      { type: "date", title: "Preferred delivery date" },
      { type: "long_text", title: "Shipping address", required: true },
      { type: "legal", title: "I agree to the terms and conditions", required: true },
    ],
  },
  {
    title: "Event RSVP",
    category: "Events",
    welcome: "Let us know if you can make it.",
    fields: [
      { type: "short_text", title: "Your name", required: true },
      { type: "yes_no", title: "Will you be attending?", required: true },
      { type: "number", title: "How many guests?" },
      { type: "multiple_choice", title: "Meal preference" },
    ],
  },
  {
    title: "Bug Report",
    category: "Product",
    welcome: "Found something broken? Help us squash it.",
    fields: [
      { type: "short_text", title: "Summary of the issue", required: true },
      { type: "opinion_scale", title: "How severe is it?" },
      { type: "long_text", title: "Steps to reproduce", required: true },
      { type: "file_upload", title: "Screenshot or recording" },
    ],
  },
];

async function seedTemplates(workspaceId: string, userId: string) {
  for (const spec of TEMPLATES) {
    const tpl = await createForm(workspaceId, userId, { title: spec.title });
    await upsertWelcomeScreen(userId, tpl.id, { title: spec.title, description: spec.welcome });
    for (const f of spec.fields) {
      const created = await createField(userId, tpl.id, { type: f.type });
      await updateField(userId, tpl.id, created.id, { title: f.title, required: f.required });
    }
    // Publish (so the public renderer can preview) and flag as a template.
    await publishForm(userId, tpl.id);
    await db
      .update(forms)
      .set({ isTemplate: true, templateCategory: spec.category })
      .where(eq(forms.id, tpl.id));
  }
  logger.info(`✅ Seeded ${TEMPLATES.length} templates`);
}

main().catch((err) => {
  logger.error({ err }, "Seed failed");
  process.exit(1);
});
