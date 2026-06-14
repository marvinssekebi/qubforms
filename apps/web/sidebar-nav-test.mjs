import { chromium } from "playwright";

const BASE = "http://localhost:5173";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push("PAGEERROR: " + e.message));

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

try {
  // Login (seeded user). The SPA redirects client-side after auth, so wait for
  // the URL to actually leave /login rather than racing networkidle.
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill("#email", "admin1@qubforms.test");
  await page.fill("#password", "QubForms123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/workspaces\//, { timeout: 10000 }).catch(() => {});
  check("login", !page.url().includes("/login"), `url=${page.url()}`);

  // Lands on a workspace URL with the sidebar
  check("on workspace url", /\/workspaces\//.test(page.url()), page.url());
  await page.locator('[data-testid="sidebar"]').waitFor({ state: "visible", timeout: 4000 });
  check("sidebar visible", (await page.locator('[data-testid="sidebar"]').count()) > 0);

  // All nav items present
  for (const id of ["nav-forms", "nav-templates", "nav-themes", "nav-members", "nav-settings"]) {
    check(`nav item ${id}`, (await page.locator(`[data-testid="${id}"]`).count()) > 0);
  }

  // Navigate to each section and assert the URL + a heading. `count()` does not
  // auto-wait, so wait for the heading to paint before asserting.
  const go = async (testid, expectPath, heading) => {
    await page.locator(`[data-testid="${testid}"]`).first().click();
    await page.waitForLoadState("networkidle");
    const okUrl = page.url().includes(expectPath);
    const okHead = await page
      .getByRole("heading", { name: heading })
      .first()
      .waitFor({ state: "visible", timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    check(`${testid} -> ${expectPath}`, okUrl && okHead, `url=${page.url()} head=${okHead}`);
  };
  await go("nav-templates", "/templates", /templates/i);
  await go("nav-themes", "/themes", /themes/i);
  await go("nav-members", "/members", /members/i);
  await go("nav-forms", "/workspaces/", /./); // back to index

  // Active state on the current item
  await page.locator('[data-testid="nav-themes"]').first().click();
  await page.waitForLoadState("networkidle");
  const themesCls = await page.locator('[data-testid="nav-themes"]').first().getAttribute("class");
  check("active state on themes", /text-brand-700/.test(themesCls || ""), themesCls || "");

  // Mobile drawer
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(200);
  check("sidebar hidden on mobile", !(await page.locator('[data-testid="sidebar"]').first().isVisible()));
  await page.locator('[data-testid="drawer-toggle"]').click();
  await page.waitForTimeout(200);
  check("drawer opens", (await page.locator('[data-testid="drawer-backdrop"]').count()) > 0);
  await page.locator('[data-testid="nav-members"]').last().click();
  await page.waitForLoadState("networkidle");
  check(
    "drawer navigates + closes",
    page.url().includes("/members") && (await page.locator('[data-testid="drawer-backdrop"]').count()) === 0,
    page.url(),
  );
} catch (e) {
  check("script completed", false, e.message);
  await page.screenshot({ path: "sidebar-error.png" }).catch(() => {});
} finally {
  if (consoleErrors.length) {
    console.log("\n--- Browser console errors ---");
    consoleErrors.slice(0, 15).forEach((e) => console.log("  " + e));
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
