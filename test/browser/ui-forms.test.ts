import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { Browser, Locator, Page } from "playwright-core";
import type { Forms } from "./ui-forms-fixture.tsx";
import { launchBrowser, VIEWPORT } from "./browser.ts";

declare const forms: Forms;

type Given = Record<string, unknown>;
type Sent = [name: string, value: string][];

const axeSource = await Bun.file(Bun.resolveSync("axe-core/axe.min.js", `${import.meta.dir}/../../packages/ui`)).text();

let browser: Browser;
let page: Page;
let fixture: string;
const errors: string[] = [];
/** Pages that open while a test runs, because that takes about as long as the test itself. */
const nextPages: Promise<Page>[] = [];

beforeAll(async () => {
  const entry = new URL("ui-forms-fixture.tsx", import.meta.url).pathname;
  fixture = await (await Bun.build({ entrypoints: [entry], target: "browser", minify: { whitespace: true } })).outputs[0]!.text();
  browser = await launchBrowser();
  nextPages.push(openPage(), openPage());
});
afterAll(async () => {
  await Promise.all(nextPages);
  await browser?.close();
});

beforeEach(async () => {
  errors.length = 0;
  await startOver();
});
afterEach(async () => {
  await page.close();
  expect(errors).toEqual([]);
});

async function openPage(): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  page.on("pageerror", error => errors.push(error.message));
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Forms</title>${VIEWPORT}</head><body><main id="app"></main></body></html>`);
  await page.addScriptTag({ content: fixture });
  return page;
}
/** Goes on with a new page. */
async function startOver(): Promise<void> {
  nextPages.push(openPage());
  [page] = await Promise.all([nextPages.shift()!, page?.close()]);
}

async function show(control: string, given: Given = {}, around: Parameters<Forms["show"]>[2] = {}): Promise<void> {
  await page.evaluate(([control, given, around]) => forms.show(control, given, around), [control, given, around] as const);
  await settle();
  await heard();
}

/** Lets everything end that a change sets off, some of it one frame later. */
const settle = () => page.evaluate(() => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 10)))));
/** A formatted amount has a space that does not break, which nobody could tell from others in this file. */
const plain = <Value,>(value: Value): Value => JSON.parse(JSON.stringify(value).replaceAll("\u00a0", " "));
const sent = async (form = "form") => plain(await page.evaluate(form => forms.sent(form), form) as unknown as Sent);
const heard = async () => plain(await page.evaluate(() => forms.heard()) as [string, unknown][]);
const part = (name: string) => page.locator(`#form [data-part="${name}"]`);
const textField = () => part("input").first();
const text = async () => plain(await textField().inputValue());
const file = (name: string, mimeType: string) => ({ name, mimeType, buffer: Buffer.from(name) });

async function press(button: "Send" | "Start again" | "Start the other again"): Promise<void> {
  await page.getByRole("button", { name: button, exact: true }).click();
  await settle();
}
/** What onSubmit got, or null if the browser did not let the form go. */
async function submit(): Promise<unknown> {
  await press("Send");
  return (await heard()).find(([state]) => state === "submit")?.[1] ?? null;
}

async function type(field: Locator, text: string): Promise<void> {
  await field.click();
  await field.selectText();
  await page.keyboard.type(text);
}
const chosen = async () => (await part("item").evaluateAll(items =>
  items.filter(item => (item as HTMLElement).dataset["state"] === "checked").map(item => item.textContent))).join();
const choose = async (letter: string) => {
  await page.locator('#form [data-part="trigger"], #form [role="combobox"]').first().click();
  await part("item").filter({ hasText: `Item ${letter}` }).click();
  await page.keyboard.press("Escape");
};
const checkedState = async () => (await part("root").getAttribute("data-state"))!;
const EURO = { locale: "de-DE", formatOptions: { style: "currency", currency: "EUR" } };

interface Control {
  readonly name: string;
  readonly control: string;
  readonly options?: Given;
  /** The first value, how the page shows it and what a form gets for it. */
  readonly first: readonly [given: Given, shown: string, sent: readonly string[]];
  /** The same after `change`. */
  readonly next: readonly [shown: string, sent: readonly string[]];
  readonly change: () => Promise<void>;
  readonly shown: () => Promise<string>;
  /** What a form gets if nobody has entered anything, or null if there is always a value. */
  readonly empty: readonly string[] | null;
  /** What the feature hears when the first value comes back. */
  readonly back?: unknown;
  /** How the control of a Field is found, and its name if it is more than the label. */
  readonly role: Parameters<Page["getByRole"]>[0];
  readonly fullName?: string;
  readonly hasFormOption?: false;
}

const controls: Control[] = [
  {
    name: "Select", control: "Select", role: "combobox", empty: [""], back: ["a"],
    first: [{ value: ["a"] }, "Item a", ["a"]], next: ["Item b", ["b"]],
    change: () => choose("b"), shown: () => part("value-text").innerText(),
  },
  {
    name: "Select with several", control: "Select", options: { multiple: true }, role: "combobox", empty: [""], back: ["a"],
    first: [{ value: ["a"] }, "Item a", ["a"]], next: ["Item a, Item b", ["a", "b"]],
    change: () => choose("b"), shown: () => part("value-text").innerText(),
  },
  {
    name: "Combobox", control: "Combobox", role: "combobox", empty: [""], back: ["a"],
    first: [{ value: ["a"] }, "Item a", ["Item a"]], next: ["Item b", ["Item b"]],
    change: () => choose("b"), shown: text,
  },
  {
    name: "Combobox with several", control: "Combobox", options: { multiple: true }, role: "combobox", empty: [""], back: ["a"],
    first: [{ value: ["a"] }, "Item a", ["a"]], next: ["Item a,Item b", ["a", "b"]],
    change: () => choose("b"), shown: chosen,
  },
  {
    name: "Checkbox", control: "Checkbox", role: "checkbox", empty: [], back: true,
    first: [{ checked: true }, "checked", ["on"]], next: ["unchecked", []],
    change: () => part("root").click(), shown: checkedState,
  },
  {
    name: "Switch", control: "Switch", role: "checkbox", empty: [], back: true,
    first: [{ checked: true }, "checked", ["on"]], next: ["unchecked", []],
    change: () => part("root").click(), shown: checkedState,
  },
  {
    name: "RadioGroup", control: "RadioGroup", role: "radiogroup", empty: [], back: "a",
    first: [{ value: "a" }, "Item a", ["a"]], next: ["Item b", ["b"]],
    change: () => page.getByText("Item b").click(), shown: chosen,
  },
  {
    name: "Slider", control: "Slider", role: "slider", empty: null, back: [30],
    first: [{ value: [30] }, "30", ["30"]], next: ["31", ["31"]],
    change: () => part("thumb").press("ArrowRight"), shown: async () => (await part("thumb").getAttribute("aria-valuenow"))!,
  },
  {
    name: "NumberInput", control: "NumberInput", role: "spinbutton", empty: [""], back: ["2", 2],
    first: [{ value: "2" }, "2", ["2"]], next: ["7", ["7"]],
    change: () => textField().fill("7"), shown: text,
  },
  {
    name: "NumberInput in euros", control: "NumberInput", options: EURO, role: "spinbutton", empty: [""], back: ["1.234,50 €", 1234.5],
    first: [{ value: "1.234,50 €" }, "1.234,50 €", ["1.234,50 €"]], next: ["99,50 €", ["99,50 €"]],
    change: async () => (await textField().fill("99,5"), await textField().blur()), shown: text,
  },
  {
    name: "RatingGroup", control: "RatingGroup", role: "radiogroup", empty: [""], back: 2,
    first: [{ value: 2 }, "2", ["2"]], next: ["4", ["4"]],
    change: () => part("item").nth(3).click(), shown: async () => String(await page.locator("#form [data-part=item][data-highlighted]").count()),
  },
  {
    name: "DatePicker", control: "DatePicker", role: "textbox", empty: [""], back: ["2026-12-24"], hasFormOption: false,
    first: [{ value: ["2026-12-24"] }, "12/24/2026", ["2026-12-24"]], next: ["12/28/2026", ["2026-12-28"]],
    change: async () => (await textField().fill("12/28/2026"), await textField().press("Enter")), shown: text,
  },
  {
    name: "TagsInput", control: "TagsInput", role: "textbox", empty: [""], back: ["red"],
    first: [{ value: ["red"] }, "red", ["red"]], next: ["red,green", ["red, green"]],
    change: async () => (await textField().fill("green"), await textField().press("Enter")),
    shown: async () => (await part("item-text").allTextContents()).join(),
  },
  {
    name: "PinInput", control: "PinInput", role: "group", empty: [""], back: ["1", "2", "3"],
    first: [{ value: ["1", "2", "3"] }, "1,2,3", ["123"]], next: ["7,8,9", ["789"]],
    change: async () => (await textField().click(), await page.keyboard.type("789")),
    shown: async () => (await part("input").evaluateAll(all => all.map(input => (input as HTMLInputElement).value))).join(),
  },
  {
    name: "ColorPicker", control: "ColorPicker", role: "button", fullName: "Field label select color. current color is rgba(0, 0, 0, 1)",
    empty: null, back: "#ff0000", hasFormOption: false,
    first: [{ value: "#ff0000" }, "#FF0000", ["#ff0000"]], next: ["#00FF00", ["#00ff00"]],
    change: async () => (await part("channel-input").fill("#00ff00"), await part("channel-input").press("Enter")),
    shown: () => part("channel-input").inputValue(),
  },
  {
    name: "FileUpload", control: "FileUpload", role: "button", fullName: "Field label Choose files", empty: ["file "], back: [], hasFormOption: false,
    first: [{}, "", ["file "]], next: ["b.txt", ["file b.txt"]],
    change: () => part("hidden-input").setInputFiles([file("b.txt", "text/plain")]),
    shown: async () => (await part("item-name").allTextContents()).join(),
  },
  {
    name: "PasswordInput", control: "PasswordInput", role: "textbox", empty: [""], hasFormOption: false,
    first: [{}, "", [""]], next: ["secret", ["secret"]],
    change: () => textField().fill("secret"), shown: text,
  },
  {
    name: "Editable", control: "Editable", role: "button", fullName: "Field label", empty: [""], back: "one",
    first: [{ value: "one" }, "one", ["one"]], next: ["two", ["two"]],
    change: async () => {
      if (await part("preview").isVisible()) await part("preview").click();
      await textField().fill("two");
      await textField().press("Enter");
    },
    shown: async () => (await part("preview").textContent())!,
  },
];

const asSent = (values: readonly string[]): Sent => values.map(value => ["x", value]);
const everything = async ({ shown }: Control, form?: string) => ({ shown: await shown(), sent: await sent(form) });

for (const each of controls) {
  const { name, control, options = {}, first: [given, firstShown, firstSent], next: [nextShown, nextSent], change, empty } = each;
  const start = { ...options, ...given };
  const first = { shown: firstShown, sent: asSent(firstSent) };
  const next = { shown: nextShown, sent: asSent(nextSent) };

  describe(name, () => {
    test("a form gets what is shown", async () => {
      await show(control, start);
      expect(await everything(each)).toEqual(first);
      await change();
      await settle();
      expect(await everything(each)).toEqual(next);
    });

    test("a reset brings the first value back, for the page, the form and the feature", async () => {
      await show(control, start);
      for (const again of [false, true]) {
        await change();
        await settle();
        expect(await everything(each)).toEqual(next);
        await heard();
        await press("Start again");
        expect({ again, ...await everything(each) }).toEqual({ again, ...first });
        if (each.back !== undefined) expect((await heard()).at(-1)?.[1]).toEqual(each.back);
      }
    });

    test("whoever reads a form right after its reset finds the first value", async () => {
      await show(control, start);
      await change();
      await settle();
      expect(await page.evaluate(() => {
        document.querySelector<HTMLFormElement>("#form")!.reset();
        return forms.sent();
      }).then(plain) as unknown).toEqual(asSent(firstSent));
    });

    if (empty !== null) {
      test("a form does not go without a value that is required", async () => {
        await show(control, options);
        expect(await sent()).toEqual(asSent(empty));
        await startOver();
        await show(control, { ...options, required: true });
        expect(await submit()).toBe(null);
        // The browser says what is missing next to the control, which has the focus.
        const isThere = await page.evaluate(() => {
          const focused = document.activeElement as HTMLElement;
          return focused.closest(`[data-part="root"]`) !== null && !["-1", null].includes(String(focused.tabIndex));
        });
        expect(isThere).toBe(true);
        await change();
        await settle();
        expect(await submit()).not.toBe(null);
      });
    }

    test("nobody can change it and no form gets it in a disabled fieldset, even one further out", async () => {
      await show(control, start, { fieldset: true });
      expect(await everything(each)).toEqual({ shown: firstShown, sent: [] });
      expect(await page.locator("#form [data-disabled]").count()).toBeGreaterThan(0);
      // A click would open an Editable.
      await page.locator("#form [data-part=root]").click({ force: true });
      await page.keyboard.press("Escape");
      await page.evaluate(() => forms.setFieldsetDisabled(false));
      await settle();
      expect(await page.locator("#form [data-disabled]").count()).toBe(0);
      expect(await everything(each)).toEqual(first);
      await change();
      await settle();
      expect(await everything(each)).toEqual(next);
    });

    test("disabled is not sent, read-only is", async () => {
      await show(control, { ...start, disabled: true });
      expect(await everything(each)).toEqual({ shown: firstShown, sent: [] });
      await startOver();
      await show(control, { ...start, readOnly: true, required: true });
      expect(await everything(each)).toEqual(first);
      expect(await submit()).not.toBe(null);
    });

    if (each.hasFormOption !== false) {
      test("it belongs to the form that the option names, and to no other", async () => {
        await show(control, { ...start, form: "other" });
        await change();
        await settle();
        expect(await sent()).toEqual([]);
        expect(await everything(each, "other")).toEqual(next);
        await press("Start again");
        expect(await everything(each, "other")).toEqual(next);
        await press("Start the other again");
        expect(await everything(each, "other")).toEqual(first);
      });
    }

    test("a Field names and describes it, and passes its state on", async () => {
      await show(control, options, { field: { invalid: true, required: true } });
      let found = page.locator("#form").getByRole(each.role, { name: each.fullName ?? "Field label", exact: true });
      expect(await found.count()).toBe(1);
      expect(await found.getAttribute("aria-invalid")).toBe("true");
      const description = () => found.evaluate(element =>
        element.getAttribute("aria-describedby")!.split(" ").map(id => document.getElementById(id)!.textContent).join(" "));
      expect(await description()).toBe("Description Mistake");
      if (empty !== null) expect(await submit()).toBe(null);
      // It is open now, so that people can write what is missing.
      if (name === "Editable") found = page.locator("#form").getByRole("textbox", { name: "Field label", exact: true });

      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () => {
        const { violations } = await (globalThis as any).axe.run("#form", { rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false } } });
        return violations.map(({ id, nodes }: any) => `${id}: ${nodes.map(({ html }: any) => html).join(" ")}`);
      });
      expect(violations).toEqual([]);

      await page.evaluate(() => forms.setField({ disabled: true }));
      await settle();
      expect(await sent()).toEqual([]);
      expect(await description()).toBe("Description");
      expect(await page.locator("#form [data-part=root]:not([data-scope=field]) [data-disabled]").count()).toBeGreaterThan(0);

      await page.evaluate(() => forms.setField({}));
      await settle();
      await page.getByText("Field label", { exact: true }).click();
      expect(await page.evaluate(() => document.activeElement!.closest("[data-part=root]:not([data-scope=field])") !== null)).toBe(true);
      if (name !== "Checkbox" && name !== "Switch" && empty !== null) expect(await sent()).toEqual(asSent(empty));
    });
  });
}

describe("Combobox", () => {
  test("a form gets the value instead of the text if the feature asks for it", async () => {
    await show("Combobox", { value: ["a"], formValue: "value", required: true });
    expect(await sent()).toEqual([["x", "a"]]);
    await choose("b");
    expect(await submit()).toEqual({ x: "b" });
    await press("Start again");
    expect(await sent()).toEqual([["x", "a"]]);
  });

  test("text that is no choice does not count as one", async () => {
    await show("Combobox", { formValue: "value", required: true });
    await textField().fill("nonsense");
    expect(await sent()).toEqual([["x", ""]]);
    expect(await page.evaluate(() => document.querySelector<HTMLFormElement>("#form")!.checkValidity())).toBe(false);
  });

  test("a form gets what people write themselves where that is allowed", async () => {
    for (const formValue of ["text", "value"]) {
      await startOver();
      await show("Combobox", { value: ["a"], formValue, allowCustomValue: true });
      await textField().fill("my own");
      await page.keyboard.press("Escape");
      await textField().blur();
      await settle();
      expect(await sent()).toEqual([["x", "my own"]]);
    }
  });

  test("choosing from the list sends the choice, not the search that selectionBehavior preserve leaves", async () => {
    await show("Combobox", { formValue: "value", allowCustomValue: true, selectionBehavior: "preserve" });
    const search = async () => {
      await type(textField(), "Item");
      await part("item").filter({ hasText: "Item b" }).click();
      await settle();
      expect([await text(), await sent()]).toEqual(["Item", [["x", "b"]]]);
    };
    await search();
    // Also the same choice again.
    await search();
    await textField().fill("my own");
    await settle();
    expect(await sent()).toEqual([["x", "my own"]]);
  });

  test("with several choices, a form also gets what people write themselves", async () => {
    for (const selectionBehavior of ["clear", "replace", "preserve"]) {
      await startOver();
      await show("Combobox", { multiple: true, allowCustomValue: true, selectionBehavior });
      await choose("a");
      await settle();
      expect([selectionBehavior, await sent()]).toEqual([selectionBehavior, [["x", "a"]]]);
      await textField().fill("my own");
      await page.keyboard.press("Escape");
      await textField().blur();
      await settle();
      expect([selectionBehavior, await text(), await sent()]).toEqual([selectionBehavior, "my own", [["x", "a"], ["x", "my own"]]]);
    }
  });

  test("the texts of several choices, also while typing hides some of them", async () => {
    await show("Combobox", { value: ["a", "b"], multiple: true, formValue: "text" });
    await textField().fill("Item c");
    await settle();
    expect(await sent()).toEqual([["x", "Item a"], ["x", "Item b"]]);
  });

  test("a choice whose option comes later is shown and sent", async () => {
    await page.evaluate(() => forms.setLetters([]));
    await show("Combobox", { value: ["b"] });
    await page.evaluate(() => forms.setLetters(["a", "b"]));
    await settle();
    expect([await text(), await sent()]).toEqual(["Item b", [["x", "Item b"]]]);
  });
});

test("a choice of a Select is sent even if its option has left the list", async () => {
  await show("Select", { value: ["b"] });
  await page.evaluate(() => forms.setLetters(["a"]));
  await settle();
  expect([await part("value-text").innerText(), await sent()]).toEqual(["Item b", [["x", "b"]]]);
});

describe("NumberInput", () => {
  test("a formatted number can be typed one key after the other", async () => {
    await show("NumberInput", EURO);
    await type(textField(), "1234,5");
    expect(await text()).toBe("1234,5");
    await textField().blur();
    await settle();
    expect(await sent()).toEqual([["x", "1.234,50 €"]]);
  });

  test("a comma does not cut a number off", async () => {
    for (const [locale, typed, expected] of [["de-DE", "3,5", "3.5"], ["de-DE", "1.234,5", "1234.5"], ["en-US", "1,500", "1500"]] as const) {
      await startOver();
      await show("NumberInput", { locale });
      await type(textField(), typed);
      expect((await heard()).at(-1)).toEqual(["value", [typed, Number(expected)]]);
      await textField().blur();
      await settle();
      expect([typed, await text(), await sent()]).toEqual([typed, expected, [["x", expected]]]);
    }
  });

  test("a start value is read as people write it, or as a plain number if they could not have written it", async () => {
    for (const [value, expected] of [["1.234,5", "1.234,50 €"], ["1.234", "1.234,00 €"], ["1234.5", "1.234,50 €"], ["0.5", "0,50 €"]] as const) {
      await startOver();
      await show("NumberInput", { ...EURO, value });
      expect([value, await sent()]).toEqual([value, [["x", expected]]]);
    }
  });

  test("the feature and a form can get plain numbers, whatever is shown", async () => {
    await show("NumberInput", { ...EURO, valueFormat: "number", value: "1.234", required: true });
    expect([await text(), await sent()]).toEqual(["1,23 €", [["x", "1.234"]]]);
    await type(textField(), "2345,5");
    expect((await heard()).at(-1)).toEqual(["value", ["2345.5", 2345.5]]);
    await textField().blur();
    await settle();
    expect([await text(), await sent()]).toEqual(["2.345,50 €", [["x", "2345.5"]]]);
    await press("Start again");
    expect([await text(), await sent()]).toEqual(["1,23 €", [["x", "1.234"]]]);
    await textField().fill("");
    expect(await submit()).toBe(null);
  });
});

describe("NumberInput whose options change", () => {
  const change = async (options: Given) => {
    await page.locator("#form harpy-number-input").evaluate((host, options) => {
      const element = host as unknown as { options: string };
      element.options = JSON.stringify({ ...JSON.parse(element.options), ...options });
    }, options);
    await settle();
  };

  test("a plain number stays the same in another locale and currency", async () => {
    await show("NumberInput", { ...EURO, valueFormat: "number", value: "1234.5" });
    await change({ locale: "en-US" });
    expect([await text(), await sent(), await heard()]).toEqual(["€1,234.50", [["x", "1234.5"]], []]);
    await change({ formatOptions: { style: "currency", currency: "USD" } });
    expect([await text(), await sent()]).toEqual(["$1,234.50", [["x", "1234.5"]]]);
    await change({ locale: "de-DE" });
    expect([await text(), await sent()]).toEqual(["1.234,50 $", [["x", "1234.5"]]]);
  });

  test("a reset brings back the same number after the locale has changed", async () => {
    await show("NumberInput", { ...EURO, valueFormat: "number", value: "1234.5" });
    await change({ locale: "en-US" });
    await type(textField(), "7");
    await textField().blur();
    await settle();
    await press("Start again");
    expect([await text(), await sent()]).toEqual(["€1,234.50", [["x", "1234.5"]]]);
  });
});

describe("FileUpload", () => {
  const pick = async (...names: string[]) => {
    await part("hidden-input").setInputFiles(names.map(name => file(name, name.endsWith(".png") ? "image/png" : "application/octet-stream")));
    await settle();
  };

  test("a file that was rejected is not sent", async () => {
    await show("FileUpload", { accept: "image/png" });
    await pick("program.exe");
    expect(await sent()).toEqual([["x", "file "]]);
    await pick("a.png");
    await pick("program.exe");
    await pick("program.exe");
    expect([await part("item-name").allTextContents(), await sent()]).toEqual([["a.png"], [["x", "file a.png"]]]);
  });

  test("closing the window for files without a choice keeps the last one", async () => {
    await show("FileUpload");
    await pick("a.png");
    // As the button does. The browser reports the closed window with this event, which Playwright cannot cause.
    await Promise.all([page.waitForEvent("filechooser"), part("trigger").click()]);
    await part("hidden-input").evaluate(input => input.dispatchEvent(new Event("cancel", { bubbles: true })));
    await settle();
    expect([await part("item-name").allTextContents(), await sent()]).toEqual([["a.png"], [["x", "file a.png"]]]);
  });
});

test("a component that was away from the page for a while still sends its value only once", async () => {
  for (const [control, given] of [
    ["NumberInput", { value: "2", valueFormat: "number" }],
    ["Combobox", { value: ["a"], multiple: true }],
    ["Combobox", { value: ["a"], formValue: "value" }],
  ] as const) {
    await startOver();
    await show(control, given);
    const before = await sent();
    await page.evaluate(async () => {
      const component = document.querySelector("#form")!.firstElementChild!;
      const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      component.remove();
      await frames();
      document.querySelector("#form")!.prepend(component);
      await frames();
    });
    await settle();
    expect(await sent(), control).toEqual(before);
    if (control === "NumberInput") await type(textField(), "7");
    else await choose("c");
    await settle();
    const next = control === "NumberInput" ? ["7"] : "multiple" in given ? ["a", "c"] : ["c"];
    expect(await sent(), control).toEqual(next.map(value => ["x", value]));
  }
});

test("a RadioGroup without a name is not sent, but still allows only one choice", async () => {
  await show("RadioGroup", { value: "a", name: undefined });
  await page.getByText("Item b").click();
  await settle();
  expect(await chosen()).toBe("Item b");
  expect(await page.locator("#form input:checked").count()).toBe(1);
  expect(await sent()).toEqual([]);
});

test("a range Slider sends and resets both numbers", async () => {
  await show("Slider", { value: [30, 60] });
  await part("thumb").nth(1).press("ArrowRight");
  await settle();
  expect(await sent()).toEqual([["x[]", "30"], ["x[]", "61"]]);
  await press("Start again");
  expect(await sent()).toEqual([["x[]", "30"], ["x[]", "60"]]);
});

test("a reset that the app prevents changes nothing", async () => {
  await show("Checkbox", { checked: true });
  await part("root").click();
  await page.evaluate(() => document.querySelector("#form")!.addEventListener("reset", event => event.preventDefault()));
  await press("Start again");
  expect([await checkedState(), await sent()]).toEqual(["unchecked", []]);
});

test("cancel does not bring back what was there before a reset", async () => {
  await show("Editable", { value: "one" });
  await part("preview").click();
  await textField().fill("two");
  await textField().press("Enter");
  await press("Start again");
  await part("preview").click();
  await textField().fill("three");
  await textField().press("Escape");
  await settle();
  expect([await part("preview").textContent(), await sent()]).toEqual(["one", [["x", "one"]]]);
});

describe("in a shadow root", () => {
  test("a reset brings back the first value", async () => {
    await show("Checkbox", {}, { shadow: true });
    const box = page.locator("[data-scope=checkbox][data-part=root]");
    await box.click();
    await settle();
    expect(await box.getAttribute("data-state")).toBe("checked");
    await press("Start again");
    expect(await box.getAttribute("data-state")).toBe("unchecked");
    expect(await page.locator("input[type=checkbox]").isChecked()).toBe(false);
  });
});

describe("Field", () => {
  test("its label leads to another component when the one it led to is removed", async () => {
    await show("TwoCheckboxes", {}, { field: {} });
    await page.evaluate(() => forms.removeFirstBox());
    await settle();
    await page.getByText("Field label", { exact: true }).click();
    await settle();
    expect(await sent()).toEqual([["second", "on"]]);
  });

  test("an option of the component itself wins", async () => {
    await show("Select", { value: ["a"], disabled: false, required: false }, { field: { disabled: true, required: true } });
    expect(await sent()).toEqual([["x", "a"]]);
    expect(await page.locator("#form [data-part=trigger]").getAttribute("aria-required")).toBe("false");
  });

  test("a Control decides which component it is about", async () => {
    await show("SelectAsControl", {}, { field: { invalid: true, required: true } });
    const [about, beside] = [page.getByRole("combobox", { name: "Field label" }), page.getByRole("combobox", { name: "Beside" })];
    expect([await about.getAttribute("aria-invalid"), await beside.getAttribute("aria-invalid")]).toEqual(["true", "false"]);
    expect([await about.getAttribute("aria-required"), await beside.getAttribute("aria-required")]).toEqual(["true", "false"]);
    await page.evaluate(() => forms.setField({ disabled: true }));
    await settle();
    expect(await sent()).toEqual([["beside", ""]]);
  });
});
