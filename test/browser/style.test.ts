import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const ui = new URL("../../packages/ui", import.meta.url).pathname;
const showcase = `file://${ui}/showcase/index.html`;
const axeSource = await Bun.file(Bun.resolveSync("axe-core/axe.min.js", ui)).text();

let browser: Browser;
beforeAll(async () => {
  [browser] = await Promise.all([launchBrowser(), Bun.$`bun ${ui}/showcase/build.ts`.quiet()]);
}, 30_000);
afterAll(() => browser?.close());

const styleOf = (page: Page, selector: string, property: string) =>
  page.locator(selector).evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

describe("an app that imports the style", () => {
  let server: Awaited<ReturnType<typeof serveApp>>;
  let page: Page;
  beforeAll(async () => {
    server = await serveApp({ directory: new URL("style-app", import.meta.url).pathname, port: 0 });
    page = await browser.newPage();
    await page.goto(String(server.url));
    await page.locator("#save").waitFor();
  });
  afterAll(() => server?.stop(true));

  test("has it before the page shows, with the app's own rules on top", async () => {
    const html = await (await fetch(server.url)).text();
    expect(html.indexOf("/harpy/page.css?v=")).toBeLessThan(html.indexOf("<style>"));
    expect(await styleOf(page, "#save", "background-color")).toBe("rgb(15, 118, 110)");
    expect(await styleOf(page, "#save", "border-top-left-radius")).toBe("1px");
  });

  test("lets any element decide between light and dark", async () => {
    expect(await styleOf(page, "#light", "background-color")).toBe("rgb(255, 255, 255)");
    expect(await styleOf(page, "#dark", "background-color")).toBe("rgb(40, 44, 45)");
  });

  test("has plain elements with live looks", async () => {
    expect(await page.locator("#link").getAttribute("type")).toBeNull();
    expect(await styleOf(page, "#part", "flex-grow")).toBe("1");
    await page.locator("#save").click();
    await page.locator("#save[data-busy]").waitFor();
    await page.locator("#save").evaluate(button => (button as HTMLButtonElement).click());
    await page.locator("#save:not([data-busy])").waitFor();
  });

  test("keeps space above and below the text of a textarea, wherever it stands", async () => {
    for (const textarea of ["#grouped-text", "textarea[data-scope=field]"]) {
      expect(await styleOf(page, textarea, "padding-top")).toBe("9.6px");
      expect(await styleOf(page, textarea, "padding-bottom")).toBe("9.6px");
    }
  });

  test("lets a button of the style be a part", async () => {
    const trigger = page.locator('[data-ui="button"][data-scope="dialog"]');
    expect(await trigger.getAttribute("data-tone")).toBe("danger");
    await trigger.click();
    await page.getByRole("dialog").waitFor();
  });
});

/** What opens, by the section it is in, and what opens it. */
const POPUPS: Readonly<Record<string, string>> = {
  dialog: "[data-part=trigger]", drawer: "[data-part=trigger]", popover: "[data-part=trigger]", menu: "[data-part=trigger]",
  select: "[data-part=trigger]", combobox: "input", "date-picker": "[data-part=trigger]", "color-picker": "[data-part=trigger]",
  "navigation-menu": "[data-part=trigger]",
};

for (const colorScheme of ["light", "dark"] as const) {
  test(`every component is readable and accessible in ${colorScheme}`, async () => {
    const page = await browser.newPage({ colorScheme, reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(showcase);
    await page.locator("#splitter").waitFor();
    await page.addScriptTag({ content: axeSource });
    const violations = () => page.evaluate(async () => {
      const { axe } = window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } };
      return (await axe.run()).violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join("\n")}`);
    });
    expect(await violations()).toEqual([]);
    for (const [section, trigger] of Object.entries(POPUPS)) {
      await page.locator(`#${section} .demo ${trigger}`).first().click();
      await page.locator(`#${section} [data-part=content][data-state=open]`).first().waitFor();
      // Only then is the page behind a window out of reach.
      await page.waitForFunction(id => document.activeElement?.closest(`#${id} [data-scope]`), section);
      // A slow browser takes a moment to put the page behind out of reach.
      let found = await violations();
      for (let attempt = 0; found.length > 0 && attempt < 10; attempt++) {
        await page.waitForTimeout(200);
        found = await violations();
      }
      expect(found).toEqual([]);
      await page.keyboard.press("Escape");
      await page.locator(`#${section} [data-part=content][data-state=open]`).first().waitFor({ state: "detached" }).catch(() => undefined);
    }
    expect(errors).toEqual([]);
    await page.close();
  }, 60_000);
}

test("the showcase switches between light and dark, also where a site around it has chosen one", async () => {
  const page = await browser.newPage({ colorScheme: "light" });
  await page.goto(showcase);
  const background = () => styleOf(page, "body", "background-color");
  const choose = (name: string) => page.getByRole("radiogroup", { name: "Light or dark" }).getByRole("radio", { name }).click();
  const [light, dark] = ["rgb(231, 232, 229)", "rgb(21, 23, 24)"];
  for (const embedded of ["", "light", "dark"]) {
    await page.evaluate(scheme => { document.documentElement.style.colorScheme = scheme; }, embedded);
    await choose("Dark");
    expect(await background()).toBe(dark!);
    await choose("Light");
    expect(await background()).toBe(light!);
    await choose("System");
    expect(await background()).toBe(embedded === "dark" ? dark! : light!);
  }
  await page.close();
}, 20_000);

test("details of a page stand beside it, and on a phone cover it until somebody goes back", async () => {
  const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
  await page.goto(showcase);
  const layout = page.locator("#layout");
  const list = layout.getByRole("button", { name: "Grace" });
  const details = layout.getByRole("complementary", { name: "Details" });
  const back = page.getByRole("button", { name: "All people" });
  const [listBox, detailsBox] = [(await list.boundingBox())!, (await details.boundingBox())!];
  expect(detailsBox.x).toBeGreaterThanOrEqual(listBox.x + listBox.width);
  expect(await back.isVisible()).toBe(false);

  await page.setViewportSize({ width: 390, height: 780 });
  await details.waitFor({ state: "hidden" });
  await list.click();
  await details.getByText("Plays the drums").waitFor();
  expect(await details.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 780 });
  // Nothing behind it can be reached, neither the page nor the menu of the app.
  expect(await list.isVisible()).toBe(false);
  expect(await page.getByRole("heading", { name: "Every component in its default style" }).isVisible()).toBe(false);
  await back.click();
  await details.waitFor({ state: "hidden" });
  expect(await list.isVisible()).toBe(true);
  await page.close();
});

test("rows in a card that scrolls keep the height of their text", async () => {
  const page = await browser.newPage({ viewport: { width: 700, height: 800 } });
  await page.goto(showcase);
  const card = page.getByRole("region", { name: "What to tell you about" });
  await card.waitFor();
  const { scrolls, rows } = await card.evaluate(element => {
    for (const label of element.querySelectorAll("[data-part=label]")) label.innerHTML = "A label<br>of three<br>lines";
    return {
      scrolls: element.scrollHeight > element.clientHeight,
      rows: [...element.querySelectorAll("[data-part=root]")].map(row => ({
        row: row.getBoundingClientRect().height,
        label: row.querySelector("[data-part=label]")!.getBoundingClientRect().height,
      })),
    };
  });
  expect(scrolls).toBe(true);
  expect(rows).toHaveLength(6);
  for (const { row, label } of rows) expect(row).toBeGreaterThanOrEqual(label);
  await page.close();
});

test("chips with a tone are filled when they are chosen", async () => {
  const page = await browser.newPage({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto(showcase);
  const chips = page.getByRole("group", { name: "Toppings" });
  const colorOf = (name: string) => chips.getByRole("button", { name }).evaluate(chip => getComputedStyle(chip).backgroundColor);
  expect(await colorOf("Cheese")).toBe("rgb(43, 98, 166)");
  expect(await colorOf("Basil")).toBe("rgb(255, 255, 255)");
  await page.close();
});

test("nothing is wider than a phone", async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await page.goto(showcase);
  await page.locator("#splitter").waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.close();
}, 20_000);
