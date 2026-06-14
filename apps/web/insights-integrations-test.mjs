import { chromium } from "playwright";

const BASE = "http://localhost:5173";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

try {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill("#email", "admin1@qubforms.test");
  await page.fill("#password", "QubForms123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/workspaces\//, { timeout: 10000 }).catch(() => {});
  check("login", /\/workspaces\//.test(page.url()), page.url());

  // Insights
  await page.locator('[data-testid="nav-insights"]').click();
  await page.waitForURL(/\/insights/, { timeout: 8000 });
  await page.getByRole("heading", { name: /insights/i }).first().waitFor({ state: "visible" });
  check("insights heading", true);
  // Blocks render after the query resolves (behind a spinner), so wait on one.
  const cardsOk = await page
    .getByText("Submissions", { exact: true })
    .first()
    .waitFor({ state: "visible", timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  check("insights kpi cards", cardsOk);
  check("funnel block", (await page.getByText(/conversion funnel/i).count()) > 0);
  check("device block", (await page.getByText(/by device/i).count()) > 0);
  check("trend block", (await page.getByText(/views vs submissions/i).count()) > 0);
  check("top sources block", (await page.getByText(/top sources/i).count()) > 0);
  // Period control switches without error.
  await page.locator('[data-testid="period-7d"]').click();
  await page.waitForTimeout(600);
  check("period switch", (await page.locator('[data-testid="period-7d"]').count()) > 0 && errors.length === 0);

  // Integrations (admin sees the nav item)
  const intNav = page.locator('[data-testid="nav-integrations"]');
  check("integrations nav visible (admin)", (await intNav.count()) > 0);
  await intNav.click();
  await page.waitForURL(/\/integrations/, { timeout: 8000 });
  await page.getByRole("heading", { name: /integrations/i }).first().waitFor({ state: "visible" });
  // Section headings render after the query resolves (behind a spinner).
  const sectionsOk = await page
    .getByRole("heading", { name: /webhooks/i })
    .first()
    .waitFor({ state: "visible", timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  const keysOk = (await page.getByRole("heading", { name: /api keys/i }).count()) > 0;
  check("integrations sections", sectionsOk && keysOk);
} catch (e) {
  check("script completed", false, e.message);
  await page.screenshot({ path: "rollups-error.png" }).catch(() => {});
} finally {
  if (errors.length) { console.log("\n--- page errors ---"); errors.slice(0, 10).forEach((e) => console.log("  " + e)); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
