import { and, eq } from "drizzle-orm";
import type { FieldProperties, FieldType } from "@qub/shared";
import { isProd } from "../env";
import { db, pool } from "./client";
import { forms, users, workspaces } from "./schema/index";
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
    const workspace = await db.query.workspaces.findFirst({
      where: eq(workspaces.ownerId, existing.id),
    });
    if (workspace) {
      await seedTemplates(workspace.id, existing.id);
    }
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
  fields: TemplateFieldSpec[];
}

interface TemplateFieldSpec {
  type: FieldType;
  title: string;
  description?: string;
  required?: boolean;
  properties?: FieldProperties;
}

const choices = (labels: string[]): FieldProperties => ({
  choices: labels.map((label, index) => ({
    id: `choice_${index + 1}_${label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
    label,
  })),
});

const scaleLabels = (left: string, center: string, right: string): FieldProperties => ({
  labels: { left, center, right },
});

const matrix = (rows: string[], columns: string[]): FieldProperties => ({
  rows: rows.map((label, index) => ({ id: `row_${index + 1}`, label })),
  columns: columns.map((label, index) => ({ id: `col_${index + 1}`, label })),
});

const BASE_TEMPLATES: TemplateSpec[] = [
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

const MORE_TEMPLATES: TemplateSpec[] = [
  {
    title: "Post-Purchase Feedback",
    category: "Feedback",
    welcome: "Tell us how the buying experience felt from checkout to delivery.",
    fields: [
      { type: "rating", title: "Rate your purchase experience", properties: { steps: 5, icon: "star" } },
      { type: "multiple_choice", title: "What did you buy?", properties: choices(["Starter plan", "Team plan", "Enterprise plan", "Add-on"]) },
      { type: "yes_no", title: "Did your order arrive as expected?" },
      { type: "long_text", title: "What should we improve before your next order?" },
    ],
  },
  {
    title: "Support Ticket Follow-Up",
    category: "Feedback",
    welcome: "A quick check-in after your support conversation.",
    fields: [
      { type: "opinion_scale", title: "How easy was it to get help?", properties: scaleLabels("Hard", "Okay", "Easy") },
      { type: "yes_no", title: "Was your issue resolved?", required: true },
      { type: "multiple_choice", title: "Which channel did you use?", properties: choices(["Email", "Chat", "Phone", "Help center"]) },
      { type: "long_text", title: "Anything our support team should know?" },
    ],
  },
  {
    title: "Website Experience Survey",
    category: "Feedback",
    welcome: "Help us make the website clearer and faster to use.",
    fields: [
      { type: "multiple_choice", title: "What were you trying to do today?", properties: choices(["Compare pricing", "Read docs", "Contact sales", "Manage my account"]) },
      { type: "opinion_scale", title: "How easy was it to complete?", properties: scaleLabels("Difficult", "Mixed", "Simple") },
      { type: "yes_no", title: "Did you find what you needed?" },
      { type: "long_text", title: "What was confusing or missing?" },
    ],
  },
  {
    title: "Employee Pulse Check",
    category: "Feedback",
    welcome: "Share a quick signal on how the week is going.",
    fields: [
      { type: "slider", title: "How energized do you feel this week?", properties: { min: 0, max: 100, step: 5, labels: { left: "Drained", right: "Energized" } } },
      { type: "multiple_choice", title: "What is affecting your week most?", properties: choices(["Workload", "Focus time", "Team alignment", "Personal schedule"]) },
      { type: "long_text", title: "What would help right now?" },
    ],
  },
  {
    title: "Workshop Signup",
    category: "Events",
    welcome: "Choose your workshop track and tell us what you want to learn.",
    fields: [
      { type: "short_text", title: "Full name", required: true },
      { type: "email", title: "Work email", required: true },
      { type: "dropdown", title: "Preferred workshop", properties: choices(["Beginner lab", "Advanced lab", "Leadership roundtable", "Office hours"]) },
      { type: "long_text", title: "What outcome would make this useful?" },
    ],
  },
  {
    title: "Conference Speaker Proposal",
    category: "Events",
    welcome: "Submit a session idea for our programming team.",
    fields: [
      { type: "short_text", title: "Speaker name", required: true },
      { type: "email", title: "Speaker email", required: true },
      { type: "short_text", title: "Talk title", required: true },
      { type: "dropdown", title: "Session format", properties: choices(["Lightning talk", "Breakout", "Workshop", "Panel"]) },
      { type: "long_text", title: "Talk abstract", required: true },
    ],
  },
  {
    title: "Venue Booking Request",
    category: "Events",
    welcome: "Collect event needs before confirming a venue booking.",
    fields: [
      { type: "short_text", title: "Organization name", required: true },
      { type: "date", title: "Preferred event date", required: true },
      { type: "number", title: "Expected attendees" },
      { type: "multiple_choice", title: "Room setup", properties: choices(["Theater", "Classroom", "Banquet", "Reception"]) },
      { type: "long_text", title: "Accessibility, AV, or catering notes" },
    ],
  },
  {
    title: "New Hire Onboarding",
    category: "HR",
    welcome: "Gather the details needed for a smooth first week.",
    fields: [
      { type: "short_text", title: "Legal full name", required: true },
      { type: "email", title: "Personal email", required: true },
      { type: "phone", title: "Mobile number" },
      { type: "date", title: "Start date" },
      { type: "address", title: "Mailing address", properties: { defaultCountry: "US" } },
    ],
  },
  {
    title: "Time Off Request",
    category: "HR",
    welcome: "Request time away and give managers the context they need.",
    fields: [
      { type: "short_text", title: "Employee name", required: true },
      { type: "dropdown", title: "Time off type", properties: choices(["Vacation", "Sick leave", "Personal day", "Bereavement", "Other"]) },
      { type: "date", title: "First day away", required: true },
      { type: "date", title: "Return date", required: true },
      { type: "long_text", title: "Coverage notes" },
    ],
  },
  {
    title: "Exit Interview",
    category: "HR",
    welcome: "Capture honest feedback from departing employees.",
    fields: [
      { type: "rating", title: "How would you rate your overall experience?", properties: { steps: 5, icon: "star" } },
      { type: "multiple_choice", title: "Primary reason for leaving", properties: choices(["Career growth", "Compensation", "Manager relationship", "Role fit", "Personal reasons"]) },
      { type: "long_text", title: "What should we improve for future employees?" },
      { type: "yes_no", title: "Would you consider returning in the future?" },
    ],
  },
  {
    title: "Training Needs Assessment",
    category: "HR",
    welcome: "Understand what learning support your team needs next.",
    fields: [
      { type: "short_text", title: "Team or department", required: true },
      { type: "ranking", title: "Rank the training priorities", properties: choices(["Leadership", "Technical skills", "Communication", "Compliance", "Tools"]) },
      { type: "matrix", title: "Rate current confidence by area", properties: matrix(["Tools", "Process", "Customer handling"], ["Low", "Medium", "High"]) },
      { type: "long_text", title: "Any specific training requests?" },
    ],
  },
  {
    title: "Newsletter Signup",
    category: "General",
    welcome: "Subscribe and choose the updates you care about.",
    fields: [
      { type: "email", title: "Email address", required: true },
      { type: "short_text", title: "First name" },
      { type: "multiple_choice", title: "Topics you want", properties: { ...choices(["Product updates", "Events", "Guides", "Research"]), allowMultiple: true } },
      { type: "legal", title: "I agree to receive email updates", required: true },
    ],
  },
  {
    title: "Appointment Request",
    category: "General",
    welcome: "Request a time and we will confirm availability.",
    fields: [
      { type: "short_text", title: "Your name", required: true },
      { type: "email", title: "Email", required: true },
      { type: "date", title: "Preferred date" },
      { type: "time", title: "Preferred time" },
      { type: "long_text", title: "What should we prepare for?" },
    ],
  },
  {
    title: "Volunteer Interest",
    category: "General",
    welcome: "Tell us how you would like to help.",
    fields: [
      { type: "short_text", title: "Full name", required: true },
      { type: "email", title: "Email", required: true },
      { type: "multiple_choice", title: "Volunteer areas", properties: { ...choices(["Events", "Outreach", "Operations", "Mentoring"]), allowMultiple: true } },
      { type: "long_text", title: "Relevant experience or availability" },
    ],
  },
  {
    title: "Internal Request",
    category: "General",
    welcome: "Route a general internal request to the right team.",
    fields: [
      { type: "short_text", title: "Requester name", required: true },
      { type: "dropdown", title: "Request type", properties: choices(["IT", "Facilities", "Finance", "People", "Legal"]) },
      { type: "opinion_scale", title: "Priority level", properties: scaleLabels("Low", "Medium", "Urgent") },
      { type: "long_text", title: "Describe the request", required: true },
    ],
  },
  {
    title: "Demo Request",
    category: "Sales",
    welcome: "Book a focused demo with the right context.",
    fields: [
      { type: "short_text", title: "Full name", required: true },
      { type: "email", title: "Work email", required: true },
      { type: "phone", title: "Phone number" },
      { type: "dropdown", title: "Primary use case", properties: choices(["Customer intake", "Research", "HR workflows", "Events", "Other"]) },
      { type: "long_text", title: "What should we cover in the demo?" },
    ],
  },
  {
    title: "Sales Qualification",
    category: "Sales",
    welcome: "Qualify inbound opportunities before the first call.",
    fields: [
      { type: "short_text", title: "Company", required: true },
      { type: "currency", title: "Estimated budget", properties: { currency: "USD", decimals: 0, min: 0, max: null } },
      { type: "dropdown", title: "Buying timeline", properties: choices(["This month", "This quarter", "This year", "Exploring"]) },
      { type: "yes_no", title: "Are you the decision maker?" },
      { type: "long_text", title: "What business problem are you solving?" },
    ],
  },
  {
    title: "Partner Inquiry",
    category: "Sales",
    welcome: "Tell us about the partnership opportunity.",
    fields: [
      { type: "short_text", title: "Organization", required: true },
      { type: "email", title: "Contact email", required: true },
      { type: "website", title: "Company website" },
      { type: "multiple_choice", title: "Partnership type", properties: choices(["Technology", "Agency", "Reseller", "Community", "Other"]) },
      { type: "long_text", title: "Describe the opportunity" },
    ],
  },
  {
    title: "Customer Expansion Survey",
    category: "Sales",
    welcome: "Identify expansion opportunities with existing customers.",
    fields: [
      { type: "short_text", title: "Account name", required: true },
      { type: "multiple_choice", title: "Interested products", properties: { ...choices(["Analytics", "Integrations", "Security", "More seats"]), allowMultiple: true } },
      { type: "number", title: "Additional seats needed" },
      { type: "dropdown", title: "Expansion timeline", properties: choices(["Now", "30 days", "90 days", "Next renewal"]) },
      { type: "long_text", title: "What would unlock expansion?" },
    ],
  },
  {
    title: "Quote Request",
    category: "Commerce",
    welcome: "Gather the details needed to prepare an accurate quote.",
    fields: [
      { type: "short_text", title: "Company name", required: true },
      { type: "email", title: "Contact email", required: true },
      { type: "multiple_choice", title: "Products or services", properties: { ...choices(["Implementation", "Licenses", "Support", "Training"]), allowMultiple: true } },
      { type: "currency", title: "Target budget", properties: { currency: "USD", decimals: 0, min: 0, max: null } },
      { type: "long_text", title: "Project details" },
    ],
  },
  {
    title: "Subscription Upgrade",
    category: "Commerce",
    welcome: "Request a plan change for an existing account.",
    fields: [
      { type: "email", title: "Account email", required: true },
      { type: "dropdown", title: "Current plan", properties: choices(["Free", "Starter", "Team", "Business"]) },
      { type: "dropdown", title: "Requested plan", properties: choices(["Starter", "Team", "Business", "Enterprise"]) },
      { type: "number", title: "Seats needed" },
      { type: "date", title: "Preferred upgrade date" },
    ],
  },
  {
    title: "Return Authorization",
    category: "Commerce",
    welcome: "Collect return details before issuing an authorization.",
    fields: [
      { type: "short_text", title: "Order number", required: true },
      { type: "email", title: "Customer email", required: true },
      { type: "multiple_choice", title: "Return reason", properties: choices(["Damaged", "Wrong item", "No longer needed", "Other"]) },
      { type: "file_upload", title: "Upload product photo" },
      { type: "long_text", title: "Additional notes" },
    ],
  },
  {
    title: "Vendor Intake",
    category: "Commerce",
    welcome: "Collect supplier information before procurement review.",
    fields: [
      { type: "short_text", title: "Vendor name", required: true },
      { type: "website", title: "Vendor website" },
      { type: "email", title: "Primary contact email", required: true },
      { type: "multiple_choice", title: "Vendor category", properties: choices(["Software", "Services", "Facilities", "Marketing", "Other"]) },
      { type: "file_upload", title: "Upload W-9, insurance, or compliance docs" },
    ],
  },
  {
    title: "Feature Request",
    category: "Product",
    welcome: "Capture product ideas with enough context to prioritize.",
    fields: [
      { type: "short_text", title: "Feature title", required: true },
      { type: "long_text", title: "What problem would this solve?", required: true },
      { type: "dropdown", title: "Who is affected?", properties: choices(["End users", "Admins", "Developers", "Support team"]) },
      { type: "opinion_scale", title: "How important is this?", properties: scaleLabels("Nice to have", "Useful", "Critical") },
    ],
  },
  {
    title: "Beta Tester Signup",
    category: "Product",
    welcome: "Recruit the right users for your next product beta.",
    fields: [
      { type: "short_text", title: "Name", required: true },
      { type: "email", title: "Email", required: true },
      { type: "multiple_choice", title: "Primary role", properties: choices(["Admin", "Builder", "Analyst", "Developer"]) },
      { type: "yes_no", title: "Can we contact you for a follow-up interview?" },
      { type: "long_text", title: "What workflows would you test?" },
    ],
  },
  {
    title: "Product Research Screener",
    category: "Product",
    welcome: "Screen participants for focused product research.",
    fields: [
      { type: "email", title: "Email", required: true },
      { type: "dropdown", title: "Company size", properties: choices(["1-10", "11-50", "51-250", "251-1000", "1000+"]) },
      { type: "multiple_choice", title: "Tools you use today", properties: { ...choices(["Forms", "CRM", "Spreadsheets", "Data warehouse", "Internal tools"]), allowMultiple: true } },
      { type: "time", title: "Best time for interviews" },
      { type: "long_text", title: "Tell us about your current process" },
    ],
  },
  {
    title: "Release Readiness Checklist",
    category: "Product",
    welcome: "Coordinate readiness signals before a launch.",
    fields: [
      { type: "short_text", title: "Release name", required: true },
      { type: "date", title: "Target release date", required: true },
      { type: "matrix", title: "Readiness by team", properties: matrix(["Engineering", "Support", "Marketing", "Sales"], ["Blocked", "At risk", "Ready"]) },
      { type: "file_upload", title: "Attach launch notes or checklist" },
      { type: "long_text", title: "Open risks or dependencies" },
    ],
  },
];

const EXTRA_TEMPLATES: TemplateSpec[] = [
  {
    title: "Churn Risk Survey",
    category: "Feedback",
    welcome: "Understand what is putting an account at risk before it is too late.",
    fields: [
      { type: "short_text", title: "Account or customer name", required: true },
      { type: "opinion_scale", title: "How likely are you to renew?", properties: scaleLabels("Unlikely", "Unsure", "Very likely") },
      { type: "multiple_choice", title: "What is driving risk?", properties: { ...choices(["Price", "Missing features", "Support", "Adoption", "Leadership change"]), allowMultiple: true } },
      { type: "long_text", title: "What would make staying an easy decision?" },
    ],
  },
  {
    title: "Product Documentation Feedback",
    category: "Feedback",
    welcome: "Help the docs team find unclear, missing, or outdated guidance.",
    fields: [
      { type: "website", title: "Documentation page URL" },
      { type: "multiple_choice", title: "What kind of issue did you find?", properties: choices(["Missing information", "Confusing wording", "Outdated steps", "Broken link", "Other"]) },
      { type: "rating", title: "How helpful was the page?", properties: { steps: 5, icon: "star" } },
      { type: "long_text", title: "What should the page explain better?" },
    ],
  },
  {
    title: "Sponsorship Application",
    category: "Events",
    welcome: "Collect sponsorship details before building the event partner plan.",
    fields: [
      { type: "short_text", title: "Company name", required: true },
      { type: "email", title: "Sponsorship contact email", required: true },
      { type: "dropdown", title: "Preferred sponsorship tier", properties: choices(["Community", "Bronze", "Silver", "Gold", "Custom"]) },
      { type: "currency", title: "Available budget", properties: { currency: "USD", decimals: 0, min: 0, max: null } },
      { type: "long_text", title: "What audience or outcome matters most?" },
    ],
  },
  {
    title: "Post-Event Survey",
    category: "Events",
    welcome: "Capture attendee feedback while the event is still fresh.",
    fields: [
      { type: "rating", title: "Overall event rating", properties: { steps: 5, icon: "star" } },
      { type: "multiple_choice", title: "Which parts did you attend?", properties: { ...choices(["Keynote", "Breakouts", "Workshops", "Networking", "Expo"]), allowMultiple: true } },
      { type: "nps", title: "How likely are you to attend again?" },
      { type: "long_text", title: "What should we change next time?" },
    ],
  },
  {
    title: "Performance Review Prep",
    category: "HR",
    welcome: "Help managers and employees prepare a useful review conversation.",
    fields: [
      { type: "short_text", title: "Employee name", required: true },
      { type: "long_text", title: "What were the biggest accomplishments this cycle?", required: true },
      { type: "matrix", title: "Rate confidence by area", properties: matrix(["Goals", "Collaboration", "Execution", "Growth"], ["Needs focus", "On track", "Strong"]) },
      { type: "long_text", title: "What support would help in the next cycle?" },
    ],
  },
  {
    title: "Incident Report",
    category: "HR",
    welcome: "Document workplace incidents consistently and privately.",
    fields: [
      { type: "short_text", title: "Reporter name", required: true },
      { type: "date", title: "Incident date", required: true },
      { type: "multiple_choice", title: "Incident type", properties: choices(["Safety", "Policy", "Harassment", "Equipment", "Other"]) },
      { type: "long_text", title: "Describe what happened", required: true },
      { type: "file_upload", title: "Attach supporting files" },
    ],
  },
  {
    title: "Facility Maintenance Request",
    category: "General",
    welcome: "Send facility requests with the details needed for triage.",
    fields: [
      { type: "short_text", title: "Requester name", required: true },
      { type: "short_text", title: "Location or room", required: true },
      { type: "dropdown", title: "Issue type", properties: choices(["Cleaning", "Repair", "Temperature", "Furniture", "Access"]) },
      { type: "opinion_scale", title: "Urgency", properties: scaleLabels("Low", "Normal", "Urgent") },
      { type: "long_text", title: "Describe the issue" },
    ],
  },
  {
    title: "Document Request",
    category: "General",
    welcome: "Route document requests with the right ownership and deadline.",
    fields: [
      { type: "short_text", title: "Requester name", required: true },
      { type: "email", title: "Requester email", required: true },
      { type: "multiple_choice", title: "Document type", properties: choices(["Contract", "Invoice", "Certificate", "Report", "Other"]) },
      { type: "date", title: "Needed by" },
      { type: "long_text", title: "Document details or context", required: true },
    ],
  },
  {
    title: "Account Handoff",
    category: "Sales",
    welcome: "Capture the context needed to hand a closed deal to success.",
    fields: [
      { type: "short_text", title: "Account name", required: true },
      { type: "short_text", title: "Primary stakeholder", required: true },
      { type: "multiple_choice", title: "Purchased package", properties: choices(["Starter", "Team", "Business", "Enterprise", "Custom"]) },
      { type: "date", title: "Target kickoff date" },
      { type: "long_text", title: "Key promises, risks, or implementation notes" },
    ],
  },
  {
    title: "Competitive Win-Loss",
    category: "Sales",
    welcome: "Collect structured sales learnings after a deal closes or is lost.",
    fields: [
      { type: "short_text", title: "Opportunity name", required: true },
      { type: "dropdown", title: "Outcome", properties: choices(["Won", "Lost", "No decision", "Deferred"]) },
      { type: "multiple_choice", title: "Competitors involved", properties: { ...choices(["Internal build", "Spreadsheet", "Legacy vendor", "New vendor", "None"]), allowMultiple: true } },
      { type: "ranking", title: "Rank the decision drivers", properties: choices(["Price", "Security", "Ease of use", "Integrations", "Support"]) },
      { type: "long_text", title: "What did we learn?" },
    ],
  },
  {
    title: "Purchase Requisition",
    category: "Commerce",
    welcome: "Collect purchase details before approval and procurement.",
    fields: [
      { type: "short_text", title: "Requester name", required: true },
      { type: "short_text", title: "Department", required: true },
      { type: "currency", title: "Estimated total cost", properties: { currency: "USD", decimals: 2, min: 0, max: null } },
      { type: "dropdown", title: "Purchase category", properties: choices(["Software", "Hardware", "Services", "Travel", "Supplies"]) },
      { type: "long_text", title: "Business justification", required: true },
    ],
  },
  {
    title: "Donation Form",
    category: "Commerce",
    welcome: "Collect donor intent and follow-up preferences.",
    fields: [
      { type: "short_text", title: "Donor name", required: true },
      { type: "email", title: "Receipt email", required: true },
      { type: "currency", title: "Donation amount", properties: { currency: "USD", decimals: 2, min: 1, max: null } },
      { type: "multiple_choice", title: "Donation fund", properties: choices(["General fund", "Education", "Community programs", "Emergency support"]) },
      { type: "yes_no", title: "May we recognize this donation publicly?" },
    ],
  },
  {
    title: "Usability Test Notes",
    category: "Product",
    welcome: "Standardize observations from moderated usability sessions.",
    fields: [
      { type: "short_text", title: "Participant identifier", required: true },
      { type: "multiple_choice", title: "Tested area", properties: choices(["Onboarding", "Builder", "Analytics", "Integrations", "Settings"]) },
      { type: "matrix", title: "Task success by flow", properties: matrix(["Find feature", "Complete setup", "Share result"], ["Failed", "Assisted", "Completed"]) },
      { type: "long_text", title: "Top observations and quotes" },
    ],
  },
  {
    title: "API Integration Request",
    category: "Product",
    welcome: "Collect technical integration needs before roadmap review.",
    fields: [
      { type: "short_text", title: "Integration name", required: true },
      { type: "website", title: "API documentation URL" },
      { type: "multiple_choice", title: "Integration type", properties: choices(["Webhook", "REST API", "OAuth", "Data export", "Native app"]) },
      { type: "opinion_scale", title: "Customer impact", properties: scaleLabels("Low", "Moderate", "High") },
      { type: "long_text", title: "Describe the workflow this integration should support" },
    ],
  },
];

const EXPANDED_TEMPLATES: TemplateSpec[] = [
  {
    title: "Customer Effort Score",
    category: "Feedback",
    welcome: "Measure how much effort it takes customers to get work done.",
    fields: [
      { type: "short_text", title: "Customer or account name" },
      { type: "opinion_scale", title: "How easy was this task?", properties: scaleLabels("Very hard", "Neutral", "Very easy") },
      { type: "multiple_choice", title: "Which task were you completing?", properties: choices(["Setup", "Billing", "Reporting", "Support", "Account changes"]) },
      { type: "long_text", title: "What made this easier or harder than expected?" },
    ],
  },
  {
    title: "Cancellation Feedback",
    category: "Feedback",
    welcome: "Learn why customers cancel and what could have changed the outcome.",
    fields: [
      { type: "email", title: "Account email", required: true },
      { type: "multiple_choice", title: "Main cancellation reason", properties: choices(["Too expensive", "Missing feature", "Not using it", "Switched tools", "Other"]) },
      { type: "yes_no", title: "Would you be open to a follow-up conversation?" },
      { type: "long_text", title: "What would have made the product worth keeping?" },
    ],
  },
  {
    title: "Event Check-In",
    category: "Events",
    welcome: "Check attendees in quickly and capture on-site preferences.",
    fields: [
      { type: "email", title: "Registration email", required: true },
      { type: "short_text", title: "Badge name", required: true },
      { type: "multiple_choice", title: "What are you here for?", properties: { ...choices(["Sessions", "Networking", "Sponsors", "Hiring", "Learning"]), allowMultiple: true } },
      { type: "yes_no", title: "Do you need accessibility assistance?" },
    ],
  },
  {
    title: "Event Volunteer Signup",
    category: "Events",
    welcome: "Recruit volunteers and match them to event roles.",
    fields: [
      { type: "short_text", title: "Volunteer name", required: true },
      { type: "email", title: "Email", required: true },
      { type: "multiple_choice", title: "Available roles", properties: { ...choices(["Registration", "Room host", "Speaker support", "Setup", "Cleanup"]), allowMultiple: true } },
      { type: "date", title: "Preferred volunteer date" },
      { type: "long_text", title: "Relevant experience or constraints" },
    ],
  },
  {
    title: "Employee Referral",
    category: "HR",
    welcome: "Collect employee referrals with enough detail for recruiting.",
    fields: [
      { type: "short_text", title: "Referrer name", required: true },
      { type: "short_text", title: "Candidate name", required: true },
      { type: "email", title: "Candidate email" },
      { type: "dropdown", title: "Recommended role area", properties: choices(["Engineering", "Sales", "Marketing", "Operations", "Customer success"]) },
      { type: "long_text", title: "Why would they be a strong fit?" },
    ],
  },
  {
    title: "Policy Acknowledgement",
    category: "HR",
    welcome: "Record acknowledgement for important workplace policies.",
    fields: [
      { type: "short_text", title: "Employee name", required: true },
      { type: "email", title: "Work email", required: true },
      { type: "multiple_choice", title: "Policy reviewed", properties: choices(["Code of conduct", "Security policy", "Remote work", "Expense policy", "Handbook"]) },
      { type: "legal", title: "I have read and understand this policy", required: true },
      { type: "signature", title: "Employee signature", required: true },
    ],
  },
  {
    title: "IT Access Request",
    category: "General",
    welcome: "Request access to systems, tools, or shared resources.",
    fields: [
      { type: "short_text", title: "Requester name", required: true },
      { type: "email", title: "Requester email", required: true },
      { type: "multiple_choice", title: "Access needed", properties: { ...choices(["CRM", "Analytics", "Admin console", "Shared drive", "Email group"]), allowMultiple: true } },
      { type: "date", title: "Access needed by" },
      { type: "long_text", title: "Business reason for access", required: true },
    ],
  },
  {
    title: "Travel Request",
    category: "General",
    welcome: "Collect travel details before approval and booking.",
    fields: [
      { type: "short_text", title: "Traveler name", required: true },
      { type: "short_text", title: "Destination", required: true },
      { type: "date", title: "Departure date", required: true },
      { type: "date", title: "Return date", required: true },
      { type: "currency", title: "Estimated cost", properties: { currency: "USD", decimals: 2, min: 0, max: null } },
      { type: "long_text", title: "Purpose of travel" },
    ],
  },
  {
    title: "Renewal Forecast",
    category: "Sales",
    welcome: "Capture renewal signals before account planning.",
    fields: [
      { type: "short_text", title: "Account name", required: true },
      { type: "date", title: "Renewal date", required: true },
      { type: "opinion_scale", title: "Renewal confidence", properties: scaleLabels("Low", "Medium", "High") },
      { type: "currency", title: "Forecasted renewal value", properties: { currency: "USD", decimals: 0, min: 0, max: null } },
      { type: "long_text", title: "Risks, blockers, or expansion notes" },
    ],
  },
  {
    title: "Sales Call Notes",
    category: "Sales",
    welcome: "Standardize discovery notes after customer conversations.",
    fields: [
      { type: "short_text", title: "Prospect or account", required: true },
      { type: "date", title: "Call date", required: true },
      { type: "multiple_choice", title: "Call type", properties: choices(["Discovery", "Demo", "Pricing", "Security review", "Renewal"]) },
      { type: "ranking", title: "Rank buying priorities", properties: choices(["Budget", "Timeline", "Authority", "Pain", "Technical fit"]) },
      { type: "long_text", title: "Summary and next steps", required: true },
    ],
  },
  {
    title: "Invoice Submission",
    category: "Commerce",
    welcome: "Submit invoices with the context accounting needs.",
    fields: [
      { type: "short_text", title: "Vendor or payee name", required: true },
      { type: "email", title: "Submitter email", required: true },
      { type: "currency", title: "Invoice amount", properties: { currency: "USD", decimals: 2, min: 0, max: null } },
      { type: "date", title: "Due date" },
      { type: "file_upload", title: "Upload invoice", required: true },
    ],
  },
  {
    title: "Wholesale Account Application",
    category: "Commerce",
    welcome: "Review wholesale applicants before approving special pricing.",
    fields: [
      { type: "short_text", title: "Business name", required: true },
      { type: "website", title: "Business website" },
      { type: "email", title: "Buyer email", required: true },
      { type: "dropdown", title: "Monthly order volume", properties: choices(["Under 50", "50-250", "251-1000", "1000+"]) },
      { type: "file_upload", title: "Upload resale certificate or business license" },
    ],
  },
  {
    title: "Roadmap Prioritization",
    category: "Product",
    welcome: "Collect weighted input before roadmap planning.",
    fields: [
      { type: "short_text", title: "Team or stakeholder name", required: true },
      { type: "ranking", title: "Rank roadmap themes", properties: choices(["Reliability", "Analytics", "Collaboration", "Integrations", "Mobile"]) },
      { type: "currency", title: "Estimated revenue impact", properties: { currency: "USD", decimals: 0, min: 0, max: null } },
      { type: "long_text", title: "What evidence supports this priority?" },
    ],
  },
  {
    title: "QA Test Report",
    category: "Product",
    welcome: "Capture QA results before a release candidate moves forward.",
    fields: [
      { type: "short_text", title: "Build or release candidate", required: true },
      { type: "matrix", title: "Test status by area", properties: matrix(["Core flows", "Mobile", "Integrations", "Permissions"], ["Fail", "Pass with notes", "Pass"]) },
      { type: "opinion_scale", title: "Release confidence", properties: scaleLabels("Blocked", "Caution", "Ready") },
      { type: "file_upload", title: "Attach test evidence" },
      { type: "long_text", title: "Open issues or sign-off notes" },
    ],
  },
];

const TEMPLATES: TemplateSpec[] = [
  ...BASE_TEMPLATES,
  ...MORE_TEMPLATES,
  ...EXTRA_TEMPLATES,
  ...EXPANDED_TEMPLATES,
];

async function seedTemplates(workspaceId: string, userId: string) {
  let createdCount = 0;
  let skippedCount = 0;

  for (const spec of TEMPLATES) {
    const existing = await db.query.forms.findFirst({
      where: and(
        eq(forms.title, spec.title),
        eq(forms.isTemplate, true),
        eq(forms.templateCategory, spec.category),
      ),
    });
    if (existing) {
      skippedCount += 1;
      continue;
    }

    const tpl = await createForm(workspaceId, userId, { title: spec.title });
    await upsertWelcomeScreen(userId, tpl.id, { title: spec.title, description: spec.welcome });
    for (const f of spec.fields) {
      const created = await createField(userId, tpl.id, { type: f.type });
      await updateField(userId, tpl.id, created.id, {
        title: f.title,
        description: f.description,
        required: f.required,
        properties: f.properties,
      });
    }
    // Publish (so the public renderer can preview) and flag as a template.
    await publishForm(userId, tpl.id);
    await db
      .update(forms)
      .set({ isTemplate: true, templateCategory: spec.category })
      .where(eq(forms.id, tpl.id));
    createdCount += 1;
  }
  logger.info({ createdCount, skippedCount }, "Template seed complete");
  logger.info(`✅ Seeded ${TEMPLATES.length} templates`);
}

main().catch((err) => {
  logger.error({ err }, "Seed failed");
  process.exit(1);
});
