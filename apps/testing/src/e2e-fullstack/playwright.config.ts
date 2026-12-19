import path from "node:path";
import { pathToFileURL } from "node:url";

import { defineConfig } from "@playwright/test";

import { admin, apiBase, platform, testDatabase } from "./environment";

const server = (app: string, url: string) => {
  const port = Number(new URL(url).port);
  const prepare = app === "api" ? "pnpm run predev && " : "";
  return {
    cwd: path.resolve(__dirname, "../../../", app),
    command:
      app === "admin"
        ? `pnpm run dev --host 127.0.0.1 --port ${port} --strictPort`
        : `${prepare}pnpm exec next dev --hostname 127.0.0.1 --port ${port}`,
    port,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      NODE_OPTIONS: `--import=${pathToFileURL(path.resolve(__dirname, "loopback.mjs"))}`,
      MONGODB_URI: testDatabase(),
      NEXT_PUBLIC_PLATFORM_URL: platform,
      NEXT_PUBLIC_API_URL: apiBase,
      VITE_BASE_API_URL: apiBase,
      VITE_PLATFORM_URL: platform,
      ADMIN_BASE_URL: admin,
    },
  };
};

export default defineConfig({
  testDir: __dirname,
  globalSetup: "./global-setup.ts",
  workers: 1,
  timeout: 360_000,
  expect: { timeout: 60_000 },
  reporter: [
    ["list"],
    [
      "html",
      { open: "never", outputFolder: "../../playwright-report/fullstack" },
    ],
  ],
  outputDir: "../../test-results/fullstack",
  use: {
    baseURL: platform,
    serviceWorkers: "block",
    launchOptions: {
      args: [
        "--no-proxy-server",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    server("api", apiBase),
    server("platform", platform),
    server("admin", admin),
  ],
});
