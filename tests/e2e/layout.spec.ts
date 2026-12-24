import { expect, test } from "@playwright/test";
import {
  collectErrors,
  expectNoOverflow,
  expectTheme,
  waitForFonts
} from "./helpers";

const signedInPages = [
  { path: "/dashboard", heading: /Good (morning|afternoon|evening), Eleanor/ },
  { path: "/matters", heading: "Matters" },
  { path: "/clients", heading: "Clients" },
  { path: "/tasks", heading: "Tasks" },
  { path: "/documents", heading: "Documents" },
  { path: "/calendar", heading: "Calendar & deadlines" },
  { path: "/ai", heading: "AI assistant" },
  { path: "/insights", heading: "Insights" },
  { path: "/admin", heading: "Administration" },
  { path: "/admin/members", heading: "Members" },
  { path: "/admin/roles", heading: "Roles & permissions" },
  { path: "/admin/audit", heading: "Audit log" }
];

test.describe("sign-in layout", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("shows the form and the right brand layout", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: "Sign in to your firm" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByText("eleanor@marlowfinch.demo")).toBeVisible();
    await expect(page.getByText("Legal operating system").filter({ visible: true })).toBeVisible();

    const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
    const brandPanel = page.locator("main > section").first();
    if (desktop) {
      await expect(brandPanel).toBeVisible();
      await expect(page.getByRole("heading", { name: /The operating system for the/ })).toBeVisible();
    } else {
      await expect(brandPanel).toBeHidden();
    }

    await waitForFonts(page);
    await expectTheme(page, testInfo.project.use.colorScheme === "dark");
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });
});

test.describe("signed-in pages", () => {
  for (const { path, heading } of signedInPages) {
    test(`${path} renders without overflow`, async ({ page }, testInfo) => {
      const errors = collectErrors(page);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await waitForFonts(page);
      await expectTheme(page, testInfo.project.use.colorScheme === "dark");
      await expectNoOverflow(page);
      expect(errors).toEqual([]);
    });
  }

  test("matter detail renders without overflow", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto("/matters");
    const matterLink = page.locator('a[href^="/matters/"]:not([href="/matters/new"])').first();
    await expect(matterLink).toBeVisible();
    await matterLink.click();
    await expect(page).toHaveURL(/\/matters\/[0-9a-f-]+/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(
      "That record is not available"
    );
    await expect(page.getByRole("navigation", { name: "Matter tabs" })).toBeVisible();
    await waitForFonts(page);
    await expectTheme(page, testInfo.project.use.colorScheme === "dark");
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test("theme toggle switches the theme and persists", async ({ page }, testInfo) => {
    await page.goto("/dashboard");
    const wasDark = testInfo.project.use.colorScheme === "dark";
    await expectTheme(page, wasDark);
    await page.getByRole("button", { name: "Toggle colour theme" }).click();
    await expectTheme(page, !wasDark);
    const stored = await page.evaluate(() => localStorage.getItem("veyra-theme"));
    expect(stored).toBe(wasDark ? "light" : "dark");
    await page.reload();
    await expectTheme(page, !wasDark);
  });
});
