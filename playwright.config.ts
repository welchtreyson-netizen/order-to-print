import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4197",
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: {
    command: "npm run build && node server/index.ts",
    env: {
      PORT: "4197",
      LOCAL_MODEL: process.env.TEST_LOCAL_AI ? "local" : "",
    },
    url: "http://127.0.0.1:4197/api/batch",
    reuseExistingServer: false,
  },
});
