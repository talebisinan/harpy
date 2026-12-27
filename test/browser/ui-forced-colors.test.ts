import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, Locator, Page } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = new URL("ui-forced-colors-app", import.meta.url).pathname;

let browser: Browser;
let server: Awaited<ReturnType<typeof serveApp>>;

beforeAll(async () => {
  [browser, server] = await Promise.all([launchBrowser(), serveApp({ directory, port: 0 })]);
}, 30_000);
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

// Forced colors take away backgrounds and shadows, so what is compared is what can be seen: the pixels.
for (const colorScheme of ["light", "dark"] as const) {
  describe(`forced colors, ${colorScheme}`, () => {
    let page: Page;
    beforeAll(async () => {
      page = await browser.newPage({ colorScheme, forcedColors: "active", reducedMotion: "reduce" });
      page.setDefaultTimeout(3000);
      await page.goto(String(server.url));
      await page.locator("#progress").waitFor();
    });
    afterAll(() => page?.close());

    /**
     * How many pixels a person can tell apart between two screenshots of the same size: those with a contrast of 3 to 1,
     * which is what WCAG asks of a control. Comparing the bytes would also count smoothed edges and dark on black.
     */
    const changed = (first: Buffer, second: Buffer) => page.evaluate(async images => {
      const [one, two] = await Promise.all(images.map(async image => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      }));
      const luminance = (data: Uint8ClampedArray, at: number) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, channel) => {
        const value = data[at + channel]! / 255;
        return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      }, 0.05);
      let count = 0;
      for (let at = 0; at < one!.length; at += 4) {
        const [a, b] = [luminance(one!, at), luminance(two!, at)];
        if (Math.max(a, b) / Math.min(a, b) >= 3) count++;
      }
      return count;
    }, [first.toString("base64"), second.toString("base64")]);

    /** Enough pixels to be seen: more than a few stray ones. */
    const SEEN = 20;

    /** Without the pointer or the focus on it, so that only its state shows. */
    async function look(locator: Locator): Promise<Buffer> {
      await page.mouse.move(0, 0);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      return locator.screenshot();
    }

    /** How much of the element can be told apart from the place where it is. */
    async function shows(locator: Locator): Promise<number> {
      const box = (await locator.boundingBox())!;
      const shown = await page.screenshot({ clip: box });
      await locator.evaluate(element => { (element as HTMLElement).style.visibility = "hidden"; });
      const hidden = await page.screenshot({ clip: box });
      await locator.evaluate(element => { (element as HTMLElement).style.visibility = ""; });
      return changed(shown, hidden);
    }

    for (const [name, control] of [
      ["checkbox", "#checkbox [data-part=control]"],
      ["radio", "#radio [data-part=item-control]"],
      ["switch", "#switch [data-part=control]"],
    ] as const) {
      test(`a ${name} looks different when it is on`, async () => {
        const part = page.locator(control);
        const off = await look(part);
        await part.click();
        await page.locator(`${control}[data-state=checked]`).waitFor();
        expect(await changed(off, await look(part))).toBeGreaterThan(SEEN);
      });
    }

    test("the highlighted option looks different", async () => {
      const option = page.getByRole("option", { name: "Phone" });
      const normal = await option.screenshot();
      await page.locator("#listbox [data-part=content]").focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.locator("#listbox [data-part=item][data-highlighted]", { hasText: "Phone" }).waitFor();
      expect(await changed(normal, await option.screenshot())).toBeGreaterThan(SEEN);
    });

    test("the selected tab looks different", async () => {
      const tab = page.getByRole("tab", { name: "Billing" });
      const normal = await look(tab);
      await tab.click();
      await page.locator("#tabs [role=tab][data-selected]", { hasText: "Billing" }).waitFor();
      expect(await changed(normal, await look(tab))).toBeGreaterThan(SEEN);
    });

    test("the selected day looks different", async () => {
      await page.locator("#day [data-part=trigger]").click();
      const day = page.locator("#day [data-part=table-cell-trigger]:not([data-outside-range])", { hasText: /^17$/ });
      const normal = await look(day);
      await day.click();
      await page.locator("#day [data-part=table-cell-trigger][data-selected]", { hasText: /^17$/ }).waitFor();
      expect(await changed(normal, await look(day))).toBeGreaterThan(SEEN);
      await page.locator("#day [data-part=trigger]").click();
    });

    test("the thumb of a slider and the filled part of a progress bar can be seen", async () => {
      expect(await shows(page.locator("#slider [data-part=thumb]"))).toBeGreaterThan(SEEN);
      expect(await shows(page.locator("#slider [data-part=range]"))).toBeGreaterThan(SEEN);
      expect(await shows(page.locator("#progress [data-part=range]"))).toBeGreaterThan(SEEN);
    });

    // A closed ring or a filled dot looks the same however far it has turned, and one without color not at all.
    for (const [name, selector, pseudo] of [
      ["spinner", "#spinner [data-ui=spinner]", ""],
      ["busy button", "#busy button", "::before"],
      ["busy primary button with an icon", "#busy-primary button", "::before"],
      ["busy and disabled button with an icon", "#busy-disabled button", "::before"],
    ] as const) {
      test(`a ${name} can be seen turning`, async () => {
        const turned = async (turn: number) => {
          const style = await page.addStyleTag({ content: `${selector}${pseudo} { animation: none !important; rotate: ${turn}turn !important; }` });
          const shot = await look(page.locator(selector));
          await style.evaluate(element => (element as HTMLElement).remove());
          return shot;
        };
        expect(await changed(await turned(0), await turned(0.5))).toBeGreaterThan(SEEN);
      });
    }
  });
}
