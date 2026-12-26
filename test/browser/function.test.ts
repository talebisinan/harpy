import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = new URL("./function-app", import.meta.url).pathname;
let browser: Browser;
let server: Awaited<ReturnType<typeof serveApp>>;

beforeAll(async () => {
  [browser, server] = await Promise.all([launchBrowser(), serveApp({ directory, port: 0 })]);
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

for (const place of ["page", "background"]) {
  test(`a feature in the ${place} calls functions in the background`, async () => {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${server.url}#${place}`);
    const resultOf = async (button: string) => {
      await page.getByText(button, { exact: true }).click();
      await page.waitForFunction(() => document.querySelector(".result")!.textContent !== "");
      const text = (await page.locator(".result").textContent())!;
      await page.reload();
      return text;
    };

    // The page keeps drawing while the function is busy.
    await page.evaluate(() => {
      let last = performance.now();
      const measure = () => {
        const now = performance.now();
        Object.assign(globalThis, { longest: Math.max((globalThis as { longest?: number }).longest ?? 0, now - last) });
        last = now;
        requestAnimationFrame(measure);
      };
      requestAnimationFrame(measure);
    });
    await page.getByText("One", { exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".result")!.textContent !== "");
    expect(JSON.parse((await page.locator(".result").textContent())!)).toMatchObject({ sum: 3, inPage: false });
    expect(await page.evaluate(() => (globalThis as unknown as { longest: number }).longest)).toBeLessThan(200);
    await page.reload();

    const starts = (JSON.parse(await resultOf("Many")) as { start: number }[]).map(({ start }) => start);
    const cores = await page.evaluate(() => navigator.hardwareConcurrency);
    // One after another would put 500 ms between the first and the last.
    if (cores > 2) expect(Math.max(...starts) - Math.min(...starts)).toBeLessThan(450);

    expect(await resultOf("Fail")).toBe("RangeError: too large");
    expect(await resultOf("Misuse")).toContain("DataCloneError");
    expect(errors).toEqual([]);
    await page.close();
  }, 20_000);
}

test("the function's code reaches only the workers that run it", async () => {
  const code = (name: string) => fetch(new URL(`/harpy/${name}.js`, server.url)).then(response => response.text());
  expect(await code("functions")).toContain("only-in-functions");
  expect(await code("page")).not.toContain("only-in-functions");
  expect(await code("worker")).not.toContain("only-in-functions");
});
