import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, test } from "bun:test";
import { join } from "node:path";
import { chromium, type Browser } from "playwright-core";

// Before the app starts, so that the tests leave the real tasks alone.
process.env["DATABASE"] = ":memory:";

let server: Awaited<ReturnType<typeof serveApp>>;
let browser: Browser;
beforeAll(async () => {
  [server, browser] = await Promise.all([
    serveApp({ directory: join(import.meta.dir, ".."), port: 0 }),
    chromium.launch({ channel: "chrome" }),
  ]);
}, 30_000);
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

test("a task can be added, done and removed, and everyone sees it", async () => {
  const open = async () => {
    const page = await browser.newPage();
    await page.goto(server.url.href);
    return page;
  };
  const [ann, ben] = await Promise.all([open(), open()]);
  await ann.getByLabel("New task").fill("Water the plants");
  await ann.getByRole("button", { name: "Add" }).click();
  await ben.getByRole("checkbox", { name: "Water the plants" }).check();
  await ann.getByRole("checkbox", { name: "Water the plants", checked: true }).waitFor();

  await ann.getByRole("button", { name: "Remove Water the plants" }).click();
  await ben.getByText("Nothing to do.").waitFor();
});
