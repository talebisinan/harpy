import { handleRequests } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = join(import.meta.dir, "handler-app");
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

/** A server that isn't Harpy's: it has routes of its own, and leaves the rest to the app. */
async function host(appDirectory: string, options: { watch?: boolean } = {}) {
  const reported: string[] = [];
  const app = await handleRequests({ directory: appDirectory, onError: error => reported.push(String(error)), ...options });
  const server = Bun.serve({
    port: 0,
    routes: { "/api/hello": () => new Response("hello from the host") },
    fetch: request => app.fetch(request),
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(5_000);
  page.on("pageerror", error => reported.push(error.message));
  page.on("console", message => { if (message.type() === "error") reported.push(message.text()); });
  const requested: string[] = [];
  page.on("request", request => requested.push(new URL(request.url()).pathname));
  page.on("websocket", socket => requested.push(new URL(socket.url()).pathname));
  return {
    page, server, reported, requested,
    get: (path: string) => fetch(new URL(path, server.url)),
    async [Symbol.asyncDispose]() {
      await page.close();
      await server.stop(true);
      app.stop();
    },
  };
}

test("another server answers for an app whose features all run in the browser", async () => {
  await using hosted = await host(directory);
  const { page } = hosted;
  await page.goto(new URL("/", hosted.server.url).href);
  await page.getByRole("heading", { name: "Home after 0" }).waitFor();

  // A feature in the background, which asks the host for its data, and one on the page.
  await page.getByRole("button", { name: "Count 0" }).click();
  await page.getByRole("button", { name: "Count 1" }).waitFor();
  await page.getByText("hello from the host").waitFor();
  await page.getByRole("heading", { name: "Home after 1" }).waitFor();
  await page.getByRole("button", { name: "Move from 0" }).click();
  await page.getByRole("button", { name: "Move from 1" }).waitFor();

  // A link changes the page without loading it again, and a visit to its address gets the same page.
  await page.getByRole("link", { name: "About" }).click();
  await page.getByRole("heading", { name: "About" }).waitFor();
  await page.getByRole("button", { name: "Count 1" }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "About" }).waitFor();

  expect(hosted.reported).toEqual([]);
  // The app never looks for Harpy's own server.
  expect(hosted.requested).not.toContain("/harpy/connect");
  expect(hosted.requested).toContain("/harpy/page.js");
});

test("it answers only for pages and code", async () => {
  await using hosted = await host(directory);
  const page = await hosted.get("/about");
  expect(page.status).toBe(200);
  expect(page.headers.get("content-type")).toContain("text/html");
  const address = /src="(\/harpy\/page\.js\?v=[^"]+)"/.exec(await page.text())?.[1];
  const code = await hosted.get(address!);
  expect(code.headers.get("content-type")).toContain("text/javascript");
  expect(code.headers.get("cache-control")).toContain("immutable");

  expect((await hosted.get("/nothing-here")).status).toBe(404);
  expect((await hosted.get("/harpy/connect")).status).toBe(404);
  expect((await hosted.get("/mcp")).status).toBe(404);
  expect((await fetch(new URL("/about", hosted.server.url), { method: "POST" })).status).toBe(404);
  expect(await (await hosted.get("/api/hello")).text()).toBe("hello from the host");
});

test("with `watch`, the next visit gets the code as it is now", async () => {
  // In here, the app finds the packages of this repository.
  const copy = await mkdtemp(join(import.meta.dir, "handler-app-"));
  try {
    await cp(directory, copy, { recursive: true });
    await using hosted = await host(copy, { watch: true });
    const { page } = hosted;
    await page.goto(new URL("/about", hosted.server.url).href);
    await page.getByRole("heading", { name: "About" }).waitFor();

    const file = Bun.file(join(copy, "pages.feature.tsx"));
    await file.write((await file.text()).replace("<h1>About</h1>", "<h1>About us</h1>"));
    await expect.poll(async () => {
      await page.reload();
      return page.getByRole("heading").textContent();
    }).toBe("About us");

    // Code that cannot be built is reported, and the pages stay as they were.
    await file.write(`${await file.text()}\nexport const Broken = (;\n`);
    await expect.poll(() => hosted.reported.length).toBeGreaterThan(0);
    await page.reload();
    await page.getByRole("heading", { name: "About us" }).waitFor();
  } finally {
    await rm(copy, { recursive: true });
  }
});

test("an app with server features is refused, with the way out", async () => {
  const withServerFeatures = join(import.meta.dir, "follow-app");
  expect(handleRequests({ directory: withServerFeatures })).rejects.toThrow(
    /"[a-z-]+".* would run on the server, and handleRequests only answers for pages and code\. Use serveApp/,
  );
});
