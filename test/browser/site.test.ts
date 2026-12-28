import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { launchBrowser } from "./browser.ts";

let browser: Browser;
let out: string;
let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), "harpy-site-"));
  const built = Bun.spawnSync([process.execPath, new URL("../../site/build.ts", import.meta.url).pathname, out], { stderr: "pipe" });
  if (built.exitCode !== 0) throw new Error(String(built.stderr));
  // Only files, under /harpy/, as GitHub Pages serves them.
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith("/harpy/")) return new Response("Not found", { status: 404 });
      const file = Bun.file(join(out, pathname.slice("/harpy/".length).replace(/(^|\/)$/, "$1index.html")));
      return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
    },
  });
  browser = await launchBrowser();
}, 60_000);
afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  await rm(out, { recursive: true, force: true });
});

test("the feature of the showcase works without a server", async () => {
  const page = await browser.newPage();
  const failures: string[] = [];
  page.on("pageerror", error => failures.push(error.message));
  page.on("response", response => void (response.status() >= 400 && !response.url().endsWith("favicon.ico") && failures.push(response.url())));
  await page.goto(new URL("/harpy/", server.url).href);
  await page.click("header >> text=Showcase");

  for (let load = 0; load < 5; load++) await page.click("button >> text=Harvest 100 tons");
  await page.locator(".demo output", { hasText: "500" }).waitFor();
  await page.click("button >> text=Harvest 40 tons");
  await page.locator(".demo [role=status]", { hasText: "The silo holds 500 tons" }).waitFor();
  await page.click("button >> text=Ship it all");
  await page.locator(".demo output", { hasText: /^0$/ }).waitFor();

  await page.click("main >> text=UI components");
  await page.locator(".entry").first().waitFor();
  expect(failures).toEqual([]);
  await page.close();
}, 30_000);

test("the documentation overview does not scroll sideways on a narrow phone", async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  await page.goto(new URL("/harpy/docs/", server.url).href);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.close();
}, 30_000);
