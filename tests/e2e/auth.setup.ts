import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test as setup, type Page } from "@playwright/test";
import { authFile, priyaAuthFile, sophieAuthFile } from "./auth-file";

const DEMO_PASSWORD = "Veyra!Demo2026";

async function signIn(page: Page, email: string, firstName: string, file: string): Promise<void> {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await Promise.all([
    page.waitForURL("**/dashboard"),
    page.getByRole("button", { name: "Sign in" }).click()
  ]);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: new RegExp(`Good (morning|afternoon|evening), ${firstName}`)
    })
  ).toBeVisible();
  mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
}

setup("sign in as the demo owner", async ({ page }) => {
  await signIn(page, "eleanor@marlowfinch.demo", "Eleanor", authFile);
});

setup("sign in as Priya for read-only checks", async ({ page }) => {
  await signIn(page, "priya@marlowfinch.demo", "Priya", priyaAuthFile);
});

setup("sign in as Sophie for walled manager checks", async ({ page }) => {
  await signIn(page, "sophie@marlowfinch.demo", "Sophie", sophieAuthFile);
});
