import { defineConfig, devices } from "@playwright/test";
import { authFile } from "./tests/e2e/auth-file";

const port = Number(process.env.VEYRA_E2E_PORT ?? 3100);
const baseURL = `http://localhost:${port}`;
const launchArgs = (process.env.PLAYWRIGHT_LAUNCH_ARGS ?? "").split(" ").filter(Boolean);

const desktop = {
  ...devices["Desktop Chrome"],
  viewport: { width: 1440, height: 900 }
};

const mobile = {
  ...devices["Pixel 7"],
  viewport: { width: 390, height: 844 },
  screen: { width: 390, height: 844 }
};

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...(launchArgs.length > 0 ? { launchOptions: { args: launchArgs } } : {})
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
      use: { ...desktop }
    },
    {
      name: "desktop-light",
      dependencies: ["setup"],
      use: { ...desktop, colorScheme: "light", storageState: authFile }
    },
    {
      name: "desktop-dark",
      dependencies: ["setup"],
      use: { ...desktop, colorScheme: "dark", storageState: authFile }
    },
    {
      name: "mobile-light",
      dependencies: ["setup"],
      use: { ...mobile, colorScheme: "light", storageState: authFile }
    },
    {
      name: "mobile-dark",
      dependencies: ["setup"],
      use: { ...mobile, colorScheme: "dark", storageState: authFile }
    }
  ],
  webServer: {
    command: "node --import tsx tests/e2e/start-server.ts",
    url: `${baseURL}/sign-in`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe"
  }
});
