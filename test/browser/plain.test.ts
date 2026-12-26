import { serveApp } from "@harpy/bun";
import { buildApp } from "../../packages/bun/src/build.ts";
import { expect, test } from "bun:test";
import { launchBrowser } from "./browser.ts";

const at = (name: string) => new URL(`./${name}`, import.meta.url).pathname;

/** Shows that the code for features is there, and that the code to run them in the page is not. */
const FEATURE_CODE = "data-harpy-forbidden";
const LOCAL_CODE = "has no features that run on the page";

declare global {
  var mountMisplaced: () => void;
}

test("a page without features works and does not download the code for them", async () => {
  await using server = await serveApp({ directory: at("plain-app"), port: 0 });
  await using browser = await launchBrowser();
  const page = await browser.newPage();
  await page.goto(server.url.href);
  await page.locator("button").click();
  await page.locator("button").click();
  expect(await page.locator("button").textContent()).toBe("2");
  expect(await (await fetch(new URL("/harpy/page.js", server.url))).text()).not.toContain(FEATURE_CODE);

  const problem = page.evaluate(() => mountMisplaced());
  await expect(problem).rejects.toThrow("Features have to be in a file named *.feature.tsx");
}, 20_000);

test("only pages that run features themselves download the code to do so", async () => {
  const [elsewhere, onPage] = await Promise.all([buildApp(at("batch-list-app")), buildApp(at("batch-app"))]);
  expect(elsewhere.pageScript).toContain(FEATURE_CODE);
  expect(elsewhere.pageScript).toContain(LOCAL_CODE);
  expect(onPage.pageScript).not.toContain(LOCAL_CODE);
});

test("only places with features that connect to something download the code to do so", async () => {
  const LEFT_OUT = "has no features with connections";
  const [without, everywhere] = await Promise.all([buildApp(at("batch-app")), buildApp(at("connection-app"))]);
  expect([without.pageScript, without.workerScript].map(code => code.includes(LEFT_OUT))).toEqual([true, true]);
  expect([everywhere.pageScript, everywhere.workerScript].map(code => code.includes(LEFT_OUT))).toEqual([false, false]);
});

test("a browser loads each build of the code once", async () => {
  await using server = await serveApp({ directory: at("batch-list-app"), port: 0 });
  const html = await (await fetch(server.url)).text();
  const [address] = /\/harpy\/page\.js\?v=\w+/.exec(html)!;
  const versioned = await fetch(new URL(address, server.url));
  expect(versioned.headers.get("cache-control")).toContain("immutable");
  expect(versioned.headers.get("content-encoding")).toBe("gzip");
  expect(await versioned.text()).toMatch(/\/harpy\/worker\.js\?v=\w+/);
  // An old address may still be asked for after a new build, and must not be kept.
  for (const other of ["/harpy/page.js", "/harpy/page.js?v=old"]) {
    expect((await fetch(new URL(other, server.url))).headers.get("cache-control")).toBe("no-cache");
  }
});
