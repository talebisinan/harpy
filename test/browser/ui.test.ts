import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { Browser, Locator, Page } from "playwright-core";
import reference from "../../packages/ui/reference/index.json";
import { WIRING } from "../../packages/ui/scripts/additions.ts";
import { startSlowNetwork } from "./slow-network.ts";
import { isPhone, launchBrowser } from "./browser.ts";

const directory = new URL("ui-app", import.meta.url).pathname;
const axeSource = await Bun.file(Bun.resolveSync("axe-core/axe.min.js", `${import.meta.dir}/../../packages/ui`)).text();

let browser: Browser;
let server: Awaited<ReturnType<typeof serveApp>>;
let page: Page;
let errors: string[];

beforeAll(async () => {
  [browser, server] = await Promise.all([launchBrowser(), serveApp({ directory, port: 0 })]);
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

async function open(url: string): Promise<void> {
  await page?.close();
  page = await browser.newPage();
  page.setDefaultTimeout(3000);
  errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(url);
  await page.locator("#tooltip button").waitFor();
}

const section = (id: string) => page.locator(`#${id}`);
const output = (id: string) => section(id).locator("output");
const press = async (...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};
const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");

/** Waits, because features answer from another thread. */
async function eventually(read: () => Promise<unknown>, expected: unknown): Promise<void> {
  const deadline = Date.now() + 2500;
  let actual = await read();
  while (!Bun.deepEquals(actual, expected) && Date.now() < deadline) {
    await Bun.sleep(10);
    actual = await read();
  }
  expect(actual).toEqual(expected);
}

/** Menus take the focus one frame after they open. */
const hasFocus = (locator: Locator) =>
  eventually(() => locator.evaluate(element => element === document.activeElement), true);

for (const place of ["page", "background", "server"]) {
  describe(`features in the ${place}`, () => {
    beforeEach(() => open(`${server.url}?place=${place}`));

    test("a dialog traps the focus, closes with Escape and tells the feature", async () => {
      await page.getByRole("button", { name: "Edit profile" }).click();
      const dialog = page.getByRole("dialog", { name: "Edit profile" });
      await dialog.waitFor();
      await eventually(() => output("dialog").textContent(), "Open");
      for (let i = 0; i < 6; i++) {
        await press("Tab");
        expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
      }
      await press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await eventually(() => output("dialog").textContent(), "Closed");
      await eventually(focused, "Edit profile");
      expect(errors).toEqual([]);
    });

    test("the backdrop covers the page", async () => {
      await page.getByRole("button", { name: "Edit profile" }).click();
      const box = await page.locator("#dialog [data-part=backdrop]").boundingBox();
      const viewport = page.viewportSize()!;
      expect(box).toEqual({ x: 0, y: 0, ...viewport });
    });

    test("the feature can close a dialog", async () => {
      await page.getByRole("button", { name: "Edit profile" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      expect(await output("dialog").textContent()).toBe("Closed");
      expect(errors).toEqual([]);
    });

    test("a select works with the keyboard and in a form", async () => {
      await section("select").getByRole("combobox").focus();
      await press("Enter");
      await section("select").getByRole("listbox").waitFor();
      await press("ArrowDown", "ArrowDown", "Enter");
      await eventually(() => output("select").textContent(), "m");
      expect(await section("select").getByRole("combobox").textContent()).toStartWith("Medium");
      expect(await section("select").locator("select").evaluate(select => (select as HTMLSelectElement).value)).toBe("m");
      expect(errors).toEqual([]);
    });

    test("a combobox filters while typing", async () => {
      const input = section("combobox").getByRole("combobox");
      await input.click();
      await page.keyboard.type("en");
      await eventually(() => section("combobox").getByRole("option").allTextContents().then(all => all.map(text => text.replace("✓", "").trim())), ["Denmark", "Sweden"]);
      await page.keyboard.type("zz");
      await section("combobox").getByText("No country found").waitFor();
      await press("Backspace", "Backspace", "ArrowDown", "ArrowDown", "Enter");
      await eventually(() => output("combobox").textContent(), "Sweden");
      await eventually(() => input.inputValue(), "Sweden");
      expect(errors).toEqual([]);
    });
  });
}

describe("each component", () => {
  beforeEach(() => open(server.url.href));

  test("accordion", async () => {
    const triggers = section("accordion").getByRole("button");
    await triggers.first().focus();
    await press("ArrowDown", "Enter");
    await section("accordion").getByText("You have 30 days.").waitFor();
    await section("accordion").getByText("We ship within two days.").waitFor({ state: "hidden" });
  });

  test("avatar shows the fallback when the image fails", async () => {
    await section("avatar").getByText("AL").waitFor();
    await section("avatar").locator("img").waitFor({ state: "hidden" });
  });

  test("checkbox", async () => {
    await section("checkbox").getByText("I accept the terms").click();
    await eventually(() => output("checkbox").textContent(), "Accepted");
    await section("checkbox").getByRole("checkbox").focus();
    await press("Space");
    await eventually(() => output("checkbox").textContent(), "Not accepted");
  });

  test("clipboard", async () => {
    await section("clipboard").getByRole("button").click();
    await section("clipboard").getByText("Copied").waitFor();
    await page.evaluate(() => {
      const field = document.body.appendChild(document.createElement("textarea"));
      field.id = "pasted";
      field.focus();
    });
    await page.keyboard.press("ControlOrMeta+V");
    await eventually(() => page.locator("#pasted").inputValue(), "https://example.com/invite");
  });

  test("collapsible", async () => {
    await section("collapsible").getByRole("button").click();
    await section("collapsible").getByText("Sent on Monday.").waitFor();
  });

  test("an alert dialog stays open when the backdrop is clicked", async () => {
    await page.getByRole("button", { name: "Delete project" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete this project?" });
    await dialog.waitFor();
    await page.mouse.click(5, 5);
    await Bun.sleep(100);
    expect(await dialog.isVisible()).toBe(true);
    await dialog.getByRole("button", { name: "Delete" }).click();
    await dialog.waitFor({ state: "hidden" });
    await eventually(() => output("alert-dialog").textContent(), "Deleted");
  });

  test("drawer", async () => {
    await page.getByRole("button", { name: "Filters" }).click();
    const drawer = page.getByRole("dialog", { name: "Filters" });
    await drawer.waitFor();
    await drawer.getByRole("button", { name: "Done" }).click();
    await drawer.waitFor({ state: "hidden" });
  });

  test("field", async () => {
    const input = page.getByLabel("Email", { exact: true }).first();
    expect(await input.getAttribute("required")).toBe("");
    await input.fill("ada");
    await section("field").getByText("That does not look like an address.").waitFor();
    expect(await input.getAttribute("aria-invalid")).toBe("true");
    const descriptions = await input.evaluate(element =>
      element.getAttribute("aria-describedby")!.split(" ").map(id => document.getElementById(id)?.textContent));
    expect(descriptions).toEqual(["We only write when it matters.", "That does not look like an address."]);
    await input.fill("ada@example.com");
    await section("field").getByText("That does not look like an address.").waitFor({ state: "hidden" });
  });

  test("hover card", async () => {
    await page.getByText("@ada").hover();
    await page.getByText("Ada Lovelace wrote").waitFor();
  });

  test("listbox", async () => {
    await section("listbox").getByRole("listbox").focus();
    await press("ArrowDown", "ArrowDown", "Enter");
    await eventually(() => section("listbox").getByRole("option", { selected: true }).allTextContents(), ["Email", "Phone"]);
  });

  test("menu with a disabled item, a checkbox and a submenu", async () => {
    await section("menu").getByRole("button").focus();
    await press("Enter");
    await hasFocus(section("menu").getByRole("menu").first());
    await press("ArrowDown", "ArrowDown", "Enter");
    await eventually(() => section("menu").getByRole("menuitemcheckbox", { includeHidden: true }).getAttribute("aria-checked"), "true");

    await section("menu").getByRole("button").click();
    await section("menu").getByRole("menuitem", { name: "Share" }).hover();
    await section("menu").getByRole("menuitem", { name: "Mail" }).click();
    await eventually(() => output("menu").textContent(), "Mailed");
    await section("menu").getByRole("menuitem", { name: "Copy" }).waitFor({ state: "hidden" });
  });

  test("a submenu opens and closes with the arrow keys", async () => {
    await section("menu").getByRole("button").focus();
    await press("Enter");
    await hasFocus(section("menu").getByRole("menu").first());
    await press("End", "ArrowRight");
    await section("menu").getByRole("menuitem", { name: "Mail" }).waitFor();
    await hasFocus(section("menu").getByRole("menu").nth(1));
    await press("ArrowDown", "ArrowLeft");
    await section("menu").getByRole("menuitem", { name: "Mail" }).waitFor({ state: "hidden" });
    expect(await section("menu").getByRole("menuitem", { name: "Copy" }).isVisible()).toBe(true);
  });

  test("context menu", async () => {
    const area = page.getByText("Right-click here");
    // On a phone, a menu opens with a long press.
    if (isPhone) await area.dispatchEvent("pointerdown", { pointerType: "touch", button: 0, clientX: 20, clientY: 20 });
    else await area.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await eventually(() => output("context-menu").textContent(), "rename");
  });

  test("number input", async () => {
    const input = section("number-input").getByRole("spinbutton");
    await section("number-input").getByRole("button").last().click();
    await eventually(() => input.inputValue(), "3");
    await input.focus();
    await press("End");
    await eventually(() => input.inputValue(), "10");
  });

  test("password input", async () => {
    const input = section("password-input").locator("input");
    expect(await input.getAttribute("type")).toBe("password");
    await section("password-input").getByRole("button").click();
    await eventually(() => input.getAttribute("type"), "text");
  });

  test("pin input", async () => {
    await section("pin-input").locator("[data-part=input]").first().click();
    await page.keyboard.type("1234", { delay: 20 });
    await eventually(() => output("pin-input").textContent(), "1234");
  });

  test("a popover opens next to its button, above everything", async () => {
    const trigger = page.getByRole("button", { name: "Share" });
    await trigger.click();
    const content = page.getByRole("dialog", { name: "Share this page" });
    await content.waitFor();
    await eventually(async () => {
      const [button, box] = [await trigger.boundingBox(), await content.boundingBox()];
      return Math.abs(box!.y - button!.y - button!.height) < 20;
    }, true);
    expect(await content.evaluate(element => element.closest(":popover-open") !== null)).toBe(true);
    await press("Escape");
    await content.waitFor({ state: "hidden" });
  });

  test("progress", async () => {
    expect(await section("progress").getByRole("progressbar").getAttribute("aria-valuenow")).toBe("40");
    expect(await section("progress").locator("[data-part=value-text]").textContent()).toContain("40");
  });

  test("radio group", async () => {
    await section("radio-group").getByRole("radio").first().focus();
    await press("ArrowDown");
    await eventually(() => section("radio-group").getByRole("radio", { name: "Yearly" }).isChecked(), true);
  });

  test("rating group", async () => {
    await section("rating-group").getByRole("radio").nth(4).click();
    await eventually(() => section("rating-group").locator("input").inputValue(), "5");
  });

  test("slider", async () => {
    await section("slider").getByRole("slider").focus();
    await press("ArrowRight", "ArrowRight");
    await eventually(() => section("slider").locator("[data-part=value-text]").textContent(), "50");
  });

  test("splitter", async () => {
    const handle = section("splitter").getByRole("separator");
    const before = Number(await handle.getAttribute("aria-valuenow"));
    await handle.focus();
    await press("ArrowRight");
    await eventually(async () => Number(await handle.getAttribute("aria-valuenow")) > before, true);
  });

  test("switch", async () => {
    await section("switch").getByText("Notifications").click();
    await eventually(() => section("switch").locator("input").isChecked(), false);
  });

  test("tabs skip a disabled one", async () => {
    await section("tabs").getByRole("tab", { name: "Account" }).focus();
    await press("ArrowRight");
    await section("tabs").getByText("Your bills").waitFor();
    await press("ArrowRight");
    await section("tabs").getByText("Your account").waitFor();
  });

  test("tags input", async () => {
    const texts = () => section("tags-input").locator("[data-part=item-text]").allTextContents();
    await section("tags-input").getByPlaceholder("Add a color").fill("blue");
    await press("Enter");
    await eventually(texts, ["red", "green", "blue"]);
    await section("tags-input").locator("[data-part=item-delete-trigger]").first().click();
    await eventually(texts, ["green", "blue"]);
  });

  test("a toast waits while the pointer is on it and leaves the list when closed", async () => {
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const toast = page.getByRole("status").filter({ hasText: "Your changes are saved." });
    await toast.waitFor();
    await toast.getByRole("button", { name: "Close" }).click();
    await eventually(() => page.locator("[data-scope=toast][data-part=root]").count(), 0);
  });

  test("toggle and toggle group", async () => {
    await page.getByRole("button", { name: "Bold" }).click();
    await eventually(() => page.getByRole("button", { name: "Bold" }).getAttribute("aria-pressed"), "true");
    await section("toggle-group").getByText("Center").click();
    await eventually(() => section("toggle-group").locator("[data-state=on]").allTextContents(), ["Center"]);
  });

  test("tooltip", async () => {
    const trigger = page.getByRole("button", { name: "Archive" });
    // Scrolling closes tooltips.
    await trigger.scrollIntoViewIfNeeded();
    await Bun.sleep(100);
    await trigger.hover();
    await page.getByRole("tooltip").waitFor();
  });

  test("carousel", async () => {
    const current = () => section("carousel").locator("[data-part=indicator][aria-current]").getAttribute("aria-label");
    await section("carousel").getByRole("button", { name: "Next slide" }).click();
    await eventually(current, "Go to slide 2");
    await section("carousel").getByRole("button", { name: "Go to slide 3" }).click();
    await eventually(() => section("carousel").locator("[data-part=progress-text]").textContent(), "3 / 3");
    await eventually(() => section("carousel").getByRole("button", { name: "Next slide" }).isDisabled(), true);
    await eventually(() => section("carousel").getByText("Open sea").evaluate(slide =>
      Math.round(slide.getBoundingClientRect().left - slide.parentElement!.getBoundingClientRect().left)), 0);
  });

  test("color picker with swatches, the keyboard and a typed color", async () => {
    const formValue = () => section("color-picker").locator("[name=accent]").inputValue();
    await section("color-picker").getByRole("button", { name: "Choose a color" }).click();
    await section("color-picker").getByRole("button", { name: /#27ae60/i }).click();
    await eventually(() => output("color-picker").textContent(), "#27ae60");
    await eventually(formValue, "#27ae60");
    await section("color-picker").getByRole("slider", { name: "alpha" }).press("ArrowLeft");
    await eventually(() => output("color-picker").textContent(), "#27ae60fc");
    await press("Escape");
    const hex = section("color-picker").getByRole("textbox", { name: "hex" });
    await hex.fill("#ff0000");
    await hex.press("Enter");
    // The transparency stays.
    await eventually(() => output("color-picker").textContent(), "#ff0000fc");
    await eventually(formValue, "#ff0000fc");
  });

  test("the color area can be dragged", async () => {
    await page.addStyleTag({ content: "[data-part=area], [data-part=area-background] { width: 200px; height: 100px; }" });
    await section("color-picker").getByRole("button", { name: "Choose a color" }).click();
    const area = section("color-picker").locator("[data-part=area]");
    await area.scrollIntoViewIfNeeded();
    const box = (await area.boundingBox())!;
    await page.mouse.move(box.x + 100, box.y + 50);
    await page.mouse.down();
    await page.mouse.move(box.x + 1, box.y + 99, { steps: 4 });
    await page.mouse.up();
    await eventually(async () => Number.parseInt((await output("color-picker").textContent())!.slice(1), 16) < 0x101010, true);
  });

  const calendar = (index = 0) => section("date-picker").locator("[data-part=content]").nth(index);
  const shownMonth = (index = 0) => calendar(index).locator("[data-part=range-text]").textContent();

  test("date picker with the keyboard, across a month and past dates that are not available", async () => {
    await page.getByRole("button", { name: "Choose a day" }).click();
    await eventually(focused, "24");
    await press("ArrowRight", "Enter");
    await Bun.sleep(100);
    expect(await output("date-picker").first().textContent()).toBe("2026-12-24");
    await press("ArrowDown", "ArrowRight");
    await eventually(() => shownMonth(), "January 2027");
    await eventually(focused, "2");
    await press("Enter");
    await eventually(() => output("date-picker").first().textContent(), "2027-01-02");
    await calendar().waitFor({ state: "hidden" });
    expect(await section("date-picker").locator("[name=delivery]").inputValue()).toBe("2027-01-02");
    expect(await page.getByLabel("Delivery").inputValue()).toBe("01/02/2027");
  });

  test("one calendar shows days, months and years", async () => {
    await page.getByRole("button", { name: "Choose a day" }).click();
    await calendar().getByRole("button", { name: "December 2026" }).click();
    await calendar().getByRole("button", { name: "2026", exact: true }).click();
    await calendar().getByRole("button", { name: "2028", exact: true }).click();
    await calendar().getByRole("button", { name: "March" }).click();
    await eventually(() => shownMonth(), "March 2028");
    await calendar().getByRole("button", { name: /previous month/i }).click();
    await eventually(() => shownMonth(), "February 2028");
    await calendar().getByRole("button", { name: /February 29, 2028/ }).click();
    await eventually(() => output("date-picker").first().textContent(), "2028-02-29");
  });

  test("a typed date and a range of dates", async () => {
    await page.getByLabel("Delivery").fill("12/30/2026");
    await press("Enter");
    await eventually(() => output("date-picker").first().textContent(), "2026-12-30");
    await page.getByRole("button", { name: "Choose your stay" }).click();
    const days = calendar(1).locator("[data-part=table-cell-trigger]:not([data-outside-range])");
    await days.nth(9).click();
    await days.nth(13).click();
    await eventually(async () => (await output("date-picker").nth(1).textContent())!.replace(/\d{4}-\d\d/g, "month"), "month-10 to month-14");
    expect(await page.getByLabel("To", { exact: true }).inputValue()).toMatch(/14/);
  });

  test("editable text is saved with Enter and kept with Escape", async () => {
    await section("editable").getByRole("button", { name: "Rename" }).click();
    await hasFocus(section("editable").getByRole("textbox"));
    await page.keyboard.type("Trip to Porto");
    await press("Enter");
    await eventually(() => output("editable").textContent(), "Trip to Porto");
    await section("editable").getByText("Trip to Porto").first().dblclick();
    await hasFocus(section("editable").getByRole("textbox"));
    await page.keyboard.type("Nowhere");
    await press("Escape");
    await eventually(() => section("editable").locator("[data-part=preview]").textContent(), "Trip to Porto");
    expect(await output("editable").textContent()).toBe("Trip to Porto");
  });

  test("file upload", async () => {
    const input = section("file-upload").locator("input");
    const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    await input.setInputFiles([
      { name: "boat.png", mimeType: "image/png", buffer: pixel },
      { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Hello") },
    ]);
    await eventually(() => section("file-upload").locator("[data-part=item-name]").allTextContents(), ["boat.png"]);
    await eventually(() => output("file-upload").textContent(), "notes.txt: FILE_INVALID_TYPE");
    const image = section("file-upload").locator("img");
    await eventually(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth), 1);
    expect(await input.evaluate(element => (element as HTMLInputElement).files!.length)).toBe(1);

    // What a feature in the background does to read a file.
    const url = (await image.getAttribute("src"))!;
    const sizes = await Promise.all(page.workers().map(worker =>
      worker.evaluate(async address => (await (await fetch(address)).arrayBuffer()).byteLength, url)));
    expect(sizes.length).toBeGreaterThan(0);
    expect(new Set(sizes)).toEqual(new Set([pixel.length]));

    await section("file-upload").getByRole("button", { name: "Remove" }).click();
    await eventually(() => section("file-upload").locator("[data-part=item]").count(), 0);
    expect(await input.evaluate(element => (element as HTMLInputElement).files!.length)).toBe(0);
  });

  test("navigation menu", async () => {
    await section("navigation-menu").getByRole("button", { name: "Products" }).focus();
    await press("Enter");
    await section("navigation-menu").getByRole("link", { name: "Boats" }).waitFor();
    await press("ArrowDown");
    await eventually(focused, "Boats");
    await press("Escape");
    await section("navigation-menu").getByRole("link", { name: "Boats" }).waitFor({ state: "hidden" });
    await eventually(focused, "Products");
    await section("navigation-menu").getByRole("button", { name: "Company" }).hover();
    await section("navigation-menu").getByRole("link", { name: "Team" }).waitFor();
    expect(await section("navigation-menu").getByRole("link", { name: "Prices" }).getAttribute("aria-current")).toBe("page");
  });

  test("pagination", async () => {
    const shown = () => section("pagination").locator("[data-part=list]").textContent();
    await eventually(shown, "12345…20");
    await section("pagination").getByRole("button", { name: "page 5", exact: true }).click();
    await eventually(shown, "1…456…20");
    await section("pagination").getByRole("button", { name: "Next" }).click();
    await eventually(() => output("pagination").textContent(), "Page 6 of 20");
    expect(await section("pagination").locator("[aria-current=page]").textContent()).toBe("6");
  });

  test("scroll area", async () => {
    const top = () => section("scroll-area").locator("[data-part=thumb]").evaluate(thumb =>
      Math.round(thumb.getBoundingClientRect().top - thumb.parentElement!.getBoundingClientRect().top));
    expect(await top()).toBe(0);
    await section("scroll-area").locator("[data-part=viewport]").evaluate(viewport => { viewport.scrollTop = viewport.scrollHeight; });
    await eventually(async () => await top() > 30, true);
  });

  test("steps", async () => {
    const next = section("steps").getByRole("button", { name: "Continue" });
    await next.click();
    await section("steps").getByText("How do you want to pay?").waitFor();
    expect(await section("steps").locator("[data-part=trigger][data-complete]").textContent()).toBe("1 Address");
    await next.click();
    await section("steps").getByText("Thank you for your order.").waitFor();
    await eventually(() => next.isDisabled(), true);
  });

  test("tree view", async () => {
    await section("tree-view").getByText("src", { exact: true }).click();
    await section("tree-view").getByText("main.ts").waitFor({ state: "hidden" });
    await press("ArrowRight", "ArrowDown", "ArrowRight", "ArrowDown");
    await eventually(focused, "home.tsx");
    await press("Enter");
    await eventually(() => output("tree-view").textContent(), "src/pages/home.tsx");
    await press("p");
    await eventually(focused, "package.json");
    const folder = section("tree-view").getByRole("treeitem", { name: "pages" });
    expect(await folder.getAttribute("aria-expanded")).toBe("true");
    expect(await folder.getAttribute("aria-level")).toBe("2");
  });

  test("one button is a dialog trigger, a tooltip trigger and a component of the app", async () => {
    const button = page.getByRole("button", { name: "Settings" });
    // Scrolling closes tooltips.
    await button.scrollIntoViewIfNeeded();
    await Bun.sleep(100);
    await button.hover();
    await page.getByRole("tooltip", { name: "Opens the settings" }).waitFor();
    await button.click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Reset" }).click();
    await page.getByRole("menuitem", { name: "Reset everything" }).waitFor();
    await press("Escape");
    await page.getByRole("menuitem", { name: "Reset everything" }).waitFor({ state: "hidden" });
    expect(await dialog.isVisible()).toBe(true);
  });
});

test("accessibility rules hold, closed and open", async () => {
  await open(server.url.href);
  await page.evaluate(axeSource);
  const violations = () => page.evaluate(async () => {
    const { axe } = globalThis as unknown as { axe: { run(options: object): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } };
    const { violations: found } = await axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
    return found.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html.slice(0, 160)).join(" | ")}`);
  });
  const found: Record<string, string[]> = { closed: await violations() };
  const openers = {
    dialog: () => page.getByRole("button", { name: "Edit profile" }).click(),
    drawer: () => page.getByRole("button", { name: "Filters" }).click(),
    menu: () => section("menu").getByRole("button").click(),
    select: () => section("select").getByRole("combobox").click(),
    combobox: () => section("combobox").getByRole("combobox").click(),
    popover: () => page.getByRole("button", { name: "Share" }).click(),
    "color-picker": () => page.getByRole("button", { name: "Choose a color" }).click(),
    "date-picker": () => page.getByRole("button", { name: "Choose a day" }).click(),
  };
  for (const [name, openIt] of Object.entries(openers)) {
    await openIt();
    await section(name).locator("[data-part=content]:popover-open, [popover]:popover-open [data-part=content]").first().waitFor();
    found[name] = await violations();
    await press("Escape");
    await eventually(() => page.locator(":popover-open:not([data-scope=toast-region])").count(), 0);
  }
  expect(found).toEqual(Object.fromEntries(Object.keys(found).map(name => [name, []])));
  expect(errors).toEqual([]);
}, 30_000);

test("the reference lists every attribute that can be styled", async () => {
  await open(server.url.href);
  // The open and highlighted states add attributes of their own.
  await section("select").getByRole("combobox").click();
  await section("select").getByRole("option").first().hover();
  await page.getByRole("button", { name: "Choose your stay" }).click();
  await page.locator("#date-picker [data-part=table-cell-trigger]").first().waitFor();
  const seen = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-scope]")].flatMap(element =>
    element.getAttributeNames()
      .filter(name => name.startsWith("data-") && !name.endsWith("-item") && name !== "data-parts" && name !== "data-value")
      .map(name => ({ selector: `[data-scope="${element.dataset["scope"]}"][data-part="${element.dataset["part"]}"]`, name }))));
  const documented = new Map(reference.flatMap(({ parts }) => parts.map(({ selector, attributes }) => [selector, attributes as Record<string, string>] as const)));
  // These come from the examples, which choose a look of the default style.
  const looks = ["data-variant", "data-tone", "data-size", "data-icon"];
  const missing = seen
    // Hidden inputs are not for styling.
    .filter(({ selector, name }) => !selector.includes("hidden-") && !looks.includes(name) && !WIRING.has(name) && !(name in (documented.get(selector) ?? {})))
    .map(({ selector, name }) => `${selector} ${name}`);
  expect([...new Set(missing)]).toEqual([]);
});

test("a feature that answers late does not undo what was clicked since", async () => {
  const network = startSlowNetwork(server.port!);
  try {
    await open(`${network.url}?place=server`);
    network.setRoundTrip(400);
    const changes = await page.evaluate(async () => {
      const root = document.querySelector<HTMLElement>("#checkbox [data-part=root]")!;
      const states: string[] = [];
      new MutationObserver(() => states.push(root.dataset["state"]!)).observe(root, { attributeFilter: ["data-state"] });
      for (let click = 0; click < 3; click++) {
        root.click();
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
      return states;
    });
    expect(changes).toEqual(["checked", "unchecked", "checked"]);
    await eventually(() => output("checkbox").textContent(), "Accepted");
  } finally {
    network[Symbol.dispose]();
  }
});

test("a menu opens at once although its feature is on a server 600 ms away", async () => {
  const network = startSlowNetwork(server.port!);
  try {
    await open(`${network.url}?place=server`);
    network.setRoundTrip(600);
    const elapsed = await page.evaluate(async () => {
      const [trigger, menu] = [document.querySelector<HTMLElement>("#menu button")!, document.querySelector<HTMLElement>("#menu [role=menu]")!];
      const start = performance.now();
      trigger.click();
      while (menu.hidden) await new Promise(requestAnimationFrame);
      return performance.now() - start;
    });
    // Far below one round trip, even on a busy computer.
    expect(elapsed).toBeLessThan(300);
    await section("menu").getByRole("menuitem", { name: "Copy" }).click();
    await eventually(() => output("menu").textContent(), "copy");
  } finally {
    network[Symbol.dispose]();
  }
});

test("a calendar changes the month at once although its feature is on a server 600 ms away", async () => {
  const network = startSlowNetwork(server.port!);
  try {
    await open(`${network.url}?place=server`);
    network.setRoundTrip(600);
    await page.getByRole("button", { name: "Choose a day" }).click();
    await page.locator("#date-picker [data-part=table-cell-trigger]").first().waitFor();
    const elapsed = await page.evaluate(async () => {
      const [next, month] = ["next-trigger", "range-text"].map(part => document.querySelector<HTMLElement>(`#date-picker [data-part=${part}]`)!);
      const start = performance.now();
      next!.click();
      while (month!.textContent !== "January 2027") await new Promise(requestAnimationFrame);
      return performance.now() - start;
    });
    // Far below one round trip, even on a busy computer.
    expect(elapsed).toBeLessThan(300);
  } finally {
    network[Symbol.dispose]();
  }
});

test("a closing dialog finishes its animation first", async () => {
  await open(server.url.href);
  await page.addStyleTag({ content: `
    @keyframes leave { to { opacity: 0 } }
    [data-scope=dialog][data-part=content][data-state=closed] { animation: leave 300ms; }
    [data-scope=dialog][data-part=content] { display: flex; }
  ` });
  await page.getByRole("button", { name: "Edit profile" }).click();
  const dialog = page.locator("#dialog [data-part=content]");
  await dialog.waitFor();
  await press("Escape");
  await Bun.sleep(80);
  expect(await dialog.isVisible()).toBe(true);
  await dialog.waitFor({ state: "hidden" });
});
