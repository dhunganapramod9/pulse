import { test, expect } from "@playwright/test";
import { empty, sources, scenario } from "../model";
test("offline and empty coverage are explicit", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Waiting", { exact: true })).toBeVisible();
  await page.route("**/api/snapshot", (r) => r.abort());
  await page.getByLabel("Refresh snapshot").click();
  await expect(page.getByRole("alert")).toContainText("Disconnected");
});
test("search, keyboard, filter, service history and real replay", async ({
  page,
}) => {
  const services = sources.map((s) => ({
    ...empty(s.name),
    at: Date.now(),
    state: "operational",
  }));
  const report = {
    ...scenario,
    id: "test1",
    kind: "provider",
    updates: scenario.updates.slice(1),
  };
  await page.route("**/api/snapshot", (r) =>
    r.fulfill({ json: { services, incidents: [report] } }),
  );
  await page.goto("/");
  await page.getByLabel("Search services").fill("cloud");
  await expect(page.locator(".service")).toHaveCount(1);
  await page.locator(".service").press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Filter status").selectOption("major");
  await expect(page.getByText("No matching services.")).toBeVisible();
  await page.getByText("View history").click();
  await page.locator(".event").first().click();
  await expect(page.locator(".updates article")).toHaveCount(1);
  await expect(page.getByText(/Normal routing restored/)).toHaveCount(0);
  await page.getByLabel("Replay position").press("End");
  await expect(page.locator(".updates article")).toHaveCount(4);
});
test("mobile demo playback, evidence, download and deep link without live data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/")) calls++;
  });
  await page.goto("/demo");
  await page.getByLabel("Pause").click();
  await page.getByLabel("Playback speed").selectOption("4");
  await page.getByLabel("Play replay").click();
  await expect(page.getByText(/Normal routing restored/)).toBeVisible();
  await page.getByRole("button", { name: /Evidence lens/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Simulated scenario");
  await page.keyboard.press("Escape");
  await page.getByLabel("Share incident").click();
  const download = page.waitForEvent("download");
  await page.getByText("Download PNG").click();
  expect((await download).suggestedFilename()).toBe("pulse.png");
  const link = await page.getByLabel("Incident link").inputValue();
  await page.goto(link);
  await expect(page.locator(".updates article")).toHaveCount(5);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375);
  expect(calls).toBe(0);
});
test("map failure leaves the provider list usable", async ({ page }) => {
  await page.route("**/Globe-*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText(/Geographic view unavailable/)).toBeVisible();
  await expect(page.locator(".service")).toHaveCount(8);
});
test("live view rejects simulated data", async ({ page }) => {
  await page.route("**/api/snapshot", (r) =>
    r.fulfill({
      json: {
        services: sources.map((s) => empty(s.name)),
        incidents: [scenario],
      },
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Disconnected");
});
test("desktop globe, source drilldown and clipboard sharing", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await page.goto("/demo?at=" + scenario.updates[2].time);
  await page.getByLabel("Expand map").click();
  await page.getByLabel("Zoom in").click();
  await page.locator("canvas").press("ArrowRight");
  await page.getByLabel("Recenter").click();
  await page.getByLabel("Collapse map").click();
  await page.locator(".featured").first().click();
  await expect(page.getByRole("dialog")).toContainText("partial_outage");
  await page.keyboard.press("Escape");
  await page.getByLabel("Share incident").click();
  await page.getByText("Copy link").click();
  await expect(page.getByText("Link copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(
    page.url(),
  );
});
