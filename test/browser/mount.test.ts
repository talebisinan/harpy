import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { serveApp } from "@harpy/bun";
import { launchBrowser } from "./browser.ts";

async function visit(html: string, files: Readonly<Record<string, string>>) {
  // Inside the project, so that the app finds harpy.
  const directory = await mkdtemp(`${import.meta.dir}/tmp-app-`);
  try {
    for (const [name, content] of Object.entries({ "index.html": html, ...files })) await Bun.write(`${directory}/${name}`, content);
    await using server = await serveApp({ directory, port: 0 });
    await using browser = await launchBrowser();
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(server.url.href);
    await page.waitForTimeout(500);
    return { text: (await page.locator("body").innerText()).trim(), errors };
  } finally {
    await rm(directory, { recursive: true });
  }
}

const SCRIPT = '<script type="module" src="/harpy/page.js"></script>';
const hello = (place: string) => `import { defineFeature, runOn } from "@harpy/harpy";
  export const ${place} = runOn.${place}(defineFeature("${place}").state("from ${place}").render(({ state }) => <p>{state}</p>));`;
const files = Object.fromEntries(["page", "background", "server"].map(place => [`${place}.feature.tsx`, hello(place)]));

test("features named by the page need no script of the app", async () => {
  const names = ["page", "background", "server"].map(name => `<div data-harpy-feature="${name}"></div>`);
  const { text, errors } = await visit(`<!doctype html><body>${names.join("")}${SCRIPT}`, files);
  expect(text.split(/\s*\n\s*/)).toEqual(["from page", "from background", "from server"]);
  expect(errors).toEqual([]);
}, 20_000);

test("a wrong name or selector is reported clearly", async () => {
  const named = await visit(`<!doctype html><body><div data-harpy-feature="pgae"></div>${SCRIPT}`, files);
  expect(named.errors).toEqual(['The page names a feature "pgae", which does not exist']);
  const nothing = await visit(`<!doctype html><body>${SCRIPT}`, files);
  expect(nothing.errors[0]).toStartWith("This page shows nothing");
  const main = `import { mount } from "@harpy/harpy"; import { page } from "./page.feature.tsx"; mount(page, "#ap");`;
  const selected = await visit(`<!doctype html><body><div id="app"></div>${SCRIPT}`, { ...files, "main.tsx": main });
  expect(selected.errors).toEqual(['There is no element "#ap" on this page']);
}, 20_000);
