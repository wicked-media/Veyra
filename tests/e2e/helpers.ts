import { expect, type Page } from "@playwright/test";

interface ApiEnvelope<T> {
  data: T;
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

export async function expectNoOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth
  }));
  expect(metrics.scrollWidth, "page has horizontal overflow").toBeLessThanOrEqual(metrics.clientWidth);
}

export async function expectTheme(page: Page, dark: boolean): Promise<void> {
  const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  expect(isDark, dark ? "dark theme should be active" : "light theme should be active").toBe(dark);
}

export async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
}

export async function getApiData<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(path);
  expect(response.ok(), `GET ${path} returned ${response.status()}`).toBe(true);
  const payload = (await response.json()) as ApiEnvelope<T>;
  return payload.data;
}

export async function openMatter(page: Page, matterNumber: string, title: string): Promise<string> {
  await page.goto("/matters");
  const link = page.locator('a[href^="/matters/"]').filter({ hasText: matterNumber }).first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/matters\/[0-9a-f-]+/);
  await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  const pathname = new URL(page.url()).pathname;
  return pathname.slice(pathname.lastIndexOf("/") + 1);
}
