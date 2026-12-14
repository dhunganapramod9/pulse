import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:3166",
    launchOptions: {
      executablePath: process.env.CHROMIUM,
      args: ["--disable-webgl"],
    },
    reducedMotion: "reduce",
  },
  webServer: {
    command: "node server.ts",
    env: { PORT: "3166", DB: ":memory:" },
    port: 3166,
  },
});
