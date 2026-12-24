import { expect, test } from "@playwright/test";
import { priyaAuthFile, sophieAuthFile } from "./auth-file";
import {
  collectErrors,
  expectNoOverflow,
  expectTheme,
  getApiData,
  openMatter,
  waitForFonts
} from "./helpers";

const LEASE_MATTER_NUMBER = "MF-2026-0001";
const LEASE_MATTER_TITLE = "Harbourline — Northshore retail lease";
const LEASE_DOCUMENT_TITLE = "Executed retail lease — Northshore Plaza";

function formatInTimeZone(
  value: string | Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-AU", { ...options, timeZone }).format(date);
}

function greetingInTimeZone(date: Date, timeZone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-AU", { hour: "numeric", hourCycle: "h23", timeZone }).format(date)
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

test.describe("matter workspace chapters", () => {
  test("switches between all matter chapters", async ({ page }) => {
    const errors = collectErrors(page);
    await openMatter(page, LEASE_MATTER_NUMBER, LEASE_MATTER_TITLE);
    const tabs = page.getByRole("navigation", { name: "Matter tabs" });
    await expect(tabs).toBeVisible();
    await expect(tabs.getByRole("link", { name: "Overview", exact: true })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await waitForFonts(page);

    const chapters: { key: string; link: string | RegExp; marker: string }[] = [
      { key: "parties", link: /^Parties/, marker: "Parties and representatives" },
      { key: "tasks", link: /^Tasks/, marker: "Matter tasks" },
      { key: "documents", link: "Documents", marker: "Document register" },
      { key: "calendar", link: "Calendar", marker: "Upcoming events" },
      { key: "activity", link: "Activity", marker: "Activity timeline" },
      { key: "billing", link: "Billing", marker: "Matter financials arrive in Stage 6" },
      { key: "ai", link: "AI assistant", marker: "Matter AI threads" },
      { key: "overview", link: "Overview", marker: "Matter overview" }
    ];

    for (const chapter of chapters) {
      const tab = tabs.getByRole("link", {
        name: chapter.link,
        exact: typeof chapter.link === "string"
      });
      await tab.click();
      await expect(page).toHaveURL(new RegExp(`[?&]tab=${chapter.key}\\b`));
      await expect(tab).toHaveAttribute("aria-current", "page");
      await expect(
        page.getByRole("heading", { name: chapter.marker, exact: true })
      ).toBeVisible();
      if (chapter.key === "documents") {
        await expect(page.getByRole("heading", { name: "Add a document" })).toBeVisible();
        await expect(
          page.getByRole("button", { name: `New version of ${LEASE_DOCUMENT_TITLE}` })
        ).toBeVisible();
      }
      await expectNoOverflow(page);
    }

    expect(errors).toEqual([]);
  });
});

test.describe("matter access management", () => {
  test("adds and removes a team member and an ethical wall", async ({ page, browser }, testInfo) => {
    const errors = collectErrors(page);
    const matterId = await openMatter(page, LEASE_MATTER_NUMBER, LEASE_MATTER_TITLE);
    await expect(page.getByRole("heading", { name: "Matter team" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ethical walls" })).toBeVisible();

    const teamList = page.getByRole("list", { name: "Matter team members" });
    const residualWall = page.getByRole("button", {
      name: "Remove ethical wall for Sophie Nguyen"
    });
    if ((await residualWall.count()) > 0) {
      await residualWall.click();
      await expect(residualWall).toHaveCount(0);
    }
    const residualMember = page.getByRole("button", {
      name: "Remove Marcus Webb from the matter team"
    });
    if ((await residualMember.count()) > 0) {
      await residualMember.click();
      await expect(residualMember).toHaveCount(0);
    }

    await page
      .getByLabel("Team member", { exact: true })
      .selectOption({ label: "Marcus Webb — Accounts" });
    await page.getByLabel("Matter role").selectOption("member");
    await page.getByRole("button", { name: "Add to team" }).click();
    await expect(teamList).toContainText("Marcus Webb");
    await expect(
      page.getByRole("status").filter({ hasText: "Team member added." })
    ).toBeVisible();

    await page
      .getByLabel("Person to wall")
      .selectOption({ label: "Sophie Nguyen — Firm administrator" });
    await page.getByLabel("Reason for wall").fill("Conflict screen — synthetic Playwright wall");
    await page.getByRole("button", { name: "Apply ethical wall" }).click();
    const wallList = page.getByRole("list", { name: "Active ethical walls" });
    await expect(wallList).toContainText("Sophie Nguyen");
    await expect(wallList).toContainText("Conflict screen — synthetic Playwright wall");
    await expect(
      page.getByRole("status").filter({ hasText: "Ethical wall applied." })
    ).toBeVisible();
    await expectNoOverflow(page);

    const origin = new URL(page.url()).origin;
    const sophieContext = await browser.newContext({
      storageState: sophieAuthFile,
      baseURL: origin
    });
    try {
      const sophiePage = await sophieContext.newPage();
      await sophiePage.goto(`/matters/${matterId}?tab=overview`);
      await expect(
        sophiePage.getByRole("heading", { name: "That record is not available" })
      ).toBeVisible();
      const blockedApi = await sophiePage.request.get(`/api/v1/matters/${matterId}`);
      expect(blockedApi.status()).toBe(404);
      await sophiePage.goto("/matters");
      await expect(
        sophiePage.getByRole("heading", { level: 1, name: "Matters" })
      ).toBeVisible();
      await expect(sophiePage.getByText(LEASE_MATTER_TITLE)).toHaveCount(0);
    } finally {
      await sophieContext.close();
    }

    const tabs = page.getByRole("navigation", { name: "Matter tabs" });
    await tabs.getByRole("link", { name: "Activity" }).click();
    await expect(page.getByRole("heading", { name: "Activity timeline" })).toBeVisible();
    await expect(page.getByText("Matter — Member added").first()).toBeVisible();
    await expect(page.getByText("Matter — Wall applied").first()).toBeVisible();

    await tabs.getByRole("link", { name: "Overview", exact: true }).click();
    await page.getByRole("button", { name: "Remove ethical wall for Sophie Nguyen" }).click();
    await expect(page.getByRole("list", { name: "Active ethical walls" })).toHaveCount(0);
    await expect(page.getByText("No ethical walls are active on this matter.")).toBeVisible();

    await page.getByRole("button", { name: "Remove Marcus Webb from the matter team" }).click();
    await expect(teamList).not.toContainText("Marcus Webb");
    await expect(
      page.getByRole("button", { name: "Remove Marcus Webb from the matter team" })
    ).toHaveCount(0);

    await tabs.getByRole("link", { name: "Activity" }).click();
    await expect(page.getByText("Matter — Wall removed").first()).toBeVisible();
    await expect(page.getByText("Matter — Member removed").first()).toBeVisible();

    await waitForFonts(page);
    await expectTheme(page, testInfo.project.use.colorScheme === "dark");
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });
});

test.describe("document version upload", () => {
  test("New version dialog uploads a new version", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto("/documents");
    await expect(page.getByRole("heading", { level: 1, name: "Documents" })).toBeVisible();

    const row = page.getByRole("row").filter({ hasText: LEASE_DOCUMENT_TITLE });
    await expect(row).toBeVisible();
    const versionSpan = row.locator("td span.font-mono").first();
    const versionText = (await versionSpan.innerText()).trim();
    expect(versionText).toMatch(/^v\d+$/);
    const beforeVersion = Number(versionText.slice(1));
    const countText = (await versionSpan.locator("xpath=following-sibling::span[1]").innerText()).trim();
    const countMatch = /(\d+)\s+version/.exec(countText);
    expect(countMatch, `version count text was "${countText}"`).not.toBeNull();
    const beforeCount = countMatch ? Number(countMatch[1]) : beforeVersion;

    const trigger = row.getByRole("button", { name: `New version of ${LEASE_DOCUMENT_TITLE}` });
    await expect(trigger).toBeVisible();
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "New version" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "New version" })).toBeVisible();
    await expect(dialog.getByText(/Uploading a new version of/)).toBeVisible();
    await expect(dialog.getByText("New version file")).toBeVisible();
    const fileInput = dialog.locator('input[type="file"]');
    await expect(fileInput).toBeVisible();

    const box = await dialog.boundingBox();
    const viewport = page.viewportSize();
    expect(box, "dialog should have a bounding box").not.toBeNull();
    if (box && viewport) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    }

    const fileName = `northshore-executed-lease-${testInfo.project.name}-v${beforeVersion + 1}.txt`;
    await fileInput.setInputFiles({
      name: fileName,
      mimeType: "text/plain",
      buffer: Buffer.from("Synthetic version uploaded by the Playwright browser suite.\n")
    });
    await Promise.all([
      page.waitForURL(/\/documents\?uploaded=1/),
      dialog.getByRole("button", { name: "Add version" }).click()
    ]);

    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Document saved. It is available to everyone with access to the matter." })
    ).toBeVisible();
    await expect(page.getByRole("dialog", { name: "New version" })).toHaveCount(0);

    const updatedRow = page.getByRole("row").filter({ hasText: LEASE_DOCUMENT_TITLE });
    const nextVersion = beforeVersion + 1;
    const nextCount = beforeCount + 1;
    await expect(updatedRow.locator("td span.font-mono").first()).toHaveText(`v${nextVersion}`);
    await expect(updatedRow).toContainText(
      `· ${nextCount} version${nextCount === 1 ? "" : "s"}`
    );
    await expect(updatedRow).toContainText(fileName);

    await waitForFonts(page);
    await expectTheme(page, testInfo.project.use.colorScheme === "dark");
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });
});

test.describe("firm clock dates", () => {
  test.use({ timezoneId: "Pacific/Honolulu" });

  test("uses the firm timezone for greetings and dates", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const me = await getApiData<{ organisation: { timezone: string } }>(page, "/api/v1/me");
    const timeZone = me.organisation.timezone;
    expect(timeZone).toBe("Australia/Sydney");

    const before = new Date();
    await page.goto("/dashboard");
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    const after = new Date();

    const expectedTitles = new Set(
      [before, after].map((date) => `${greetingInTimeZone(date, timeZone)}, Eleanor`)
    );
    const title = (await heading.textContent())?.trim() ?? "";
    expect(expectedTitles.has(title), `dashboard greeting was "${title}"`).toBe(true);

    const eyebrow = heading.locator("xpath=preceding-sibling::p[1]");
    const expectedDates = new Set(
      [before, after].map((date) =>
        formatInTimeZone(date, timeZone, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric"
        })
      )
    );
    const shownDate = (await eyebrow.textContent())?.trim() ?? "";
    expect(expectedDates.has(shownDate), `dashboard date was "${shownDate}"`).toBe(true);

    const matterId = await openMatter(page, LEASE_MATTER_NUMBER, LEASE_MATTER_TITLE);
    const workspace = await getApiData<{ matter: { openedAt: string } }>(
      page,
      `/api/v1/matters/${matterId}`
    );
    const expectedOpened = formatInTimeZone(workspace.matter.openedAt, timeZone, {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
    const opened = page.locator("dt").filter({ hasText: "Opened" }).locator("+ dd");
    await expect(opened).toHaveText(expectedOpened);
    await expectNoOverflow(page);

    await waitForFonts(page);
    await expectTheme(page, testInfo.project.use.colorScheme === "dark");
    expect(errors).toEqual([]);
  });
});

test.describe("owner Members view", () => {
  test("shows member management controls", async ({ page }) => {
    await page.goto("/admin/members");
    await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
    await expect(
      page.getByText(
        "User management is restricted to firm owners and administrators. You can still see the team below.",
        { exact: true }
      )
    ).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Add a member" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Change role" })).toBeVisible();
    await expect(page.getByLabel(/^Role for /).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" }).first()).toBeVisible();
  });
});

test.describe("Priya read-only Members view", () => {
  test.use({ storageState: priyaAuthFile });

  test("shows the team without management controls", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto("/admin/members");
    await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
    await expect(
      page.getByText(
        "User management is restricted to firm owners and administrators. You can still see the team below.",
        { exact: true }
      )
    ).toBeVisible();
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Name", exact: true })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Role", exact: true })).toBeVisible();

    const priyaRow = page.getByRole("row").filter({ hasText: "Priya Nair" });
    await expect(priyaRow).toBeVisible();
    await expect(priyaRow).toContainText("priya@marlowfinch.demo");
    await expect(priyaRow).toContainText("Paralegal");

    await expect(page.getByRole("heading", { name: "Add a member" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Firm members" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "How invitations work" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Change role" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Joined" })).toHaveCount(0);
    await expect(page.getByLabel(/^Role for /)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);

    await waitForFonts(page);
    await expectTheme(page, testInfo.project.use.colorScheme === "dark");
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test("hides matter access management controls", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await openMatter(page, LEASE_MATTER_NUMBER, LEASE_MATTER_TITLE);
    const teamList = page.getByRole("list", { name: "Matter team members" });
    await expect(teamList).toContainText("Priya Nair");
    await expect(page.getByRole("button", { name: "Add to team" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Apply ethical wall" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Active ethical walls" })).toHaveCount(0);
    await expect(
      page.getByText("Only owners, administrators and principals can view or change ethical walls.")
    ).toBeVisible();
    await waitForFonts(page);
    await expectTheme(page, testInfo.project.use.colorScheme === "dark");
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });
});
