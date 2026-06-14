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

  const wsUrl = page.url().split("?")[0].replace(/\/$/, "");

  // Create a throwaway form to trash.
  await page.getByRole("button", { name: /create a form/i }).first().click();
  await page.waitForURL(/\/form\/.+\/create/, { timeout: 10000 });
  const formId = page.url().match(/\/form\/([^/]+)\/create/)?.[1] ?? "";
  check("created form", !!formId, formId);

  // Back to the dashboard, delete (→ trash).
  await page.goto(wsUrl, { waitUntil: "networkidle" });
  await page.locator('[aria-label="Form actions"]').first().click();
  await page.getByRole("button", { name: /^delete$/i }).first().click();
  await page.getByRole("button", { name: /move to trash/i }).click();
  await page.waitForTimeout(500);

  // Open Trash; the form should be there.
  await page.locator('[data-testid="nav-trash"]').click();
  await page.waitForURL(/\/trash/, { timeout: 8000 });
  await page.getByRole("heading", { name: /trash/i }).first().waitFor({ state: "visible" });
  const restoreBtn = page.getByRole("button", { name: /restore/i }).first();
  check("form in trash", (await restoreBtn.count()) > 0);

  // Restore → it leaves the trash list.
  await restoreBtn.click();
  await page.waitForTimeout(600);
  check("restore empties row", (await page.getByRole("button", { name: /restore/i }).count()) === 0);

  // Delete it again from the dashboard, then delete forever from trash.
  await page.goto(wsUrl, { waitUntil: "networkidle" });
  await page.locator('[aria-label="Form actions"]').first().click();
  await page.getByRole("button", { name: /^delete$/i }).first().click();
  await page.getByRole("button", { name: /move to trash/i }).click();
  await page.waitForTimeout(500);
  await page.locator('[data-testid="nav-trash"]').click();
  await page.waitForURL(/\/trash/, { timeout: 8000 });
  await page.getByRole("button", { name: /delete forever/i }).first().click();
  await page.getByRole("button", { name: /delete forever/i }).last().click(); // confirm dialog
  await page.waitForTimeout(600);
  check("purged from trash", (await page.getByRole("button", { name: /restore/i }).count()) === 0);
} catch (e) {
  check("script completed", false, e.message);
  await page.screenshot({ path: "trash-error.png" }).catch(() => {});
} finally {
  if (errors.length) { console.log("\n--- page errors ---"); errors.slice(0, 10).forEach((e) => console.log("  " + e)); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
