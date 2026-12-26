import { expect, test } from "bun:test";
import { elementGroups, ICON_NAMES } from "../src/elements.ts";

const read = (name: string) => Bun.file(`${import.meta.dir}/../src/style/${name}.css`).text();

test("the style knows every plain element with all its looks", async () => {
  const style = (await Promise.all(["elements", "layout", "buttons", "fields", "icons", "theme"].map(read))).join("\n");
  for (const { name, options } of elementGroups.flatMap(({ parts }) => Object.values(parts))) {
    expect(style).toContain(`[data-ui="${name}"]`);
    if ("variant" in options) {
      const [usual, ...others] = options.variant as readonly string[];
      expect(usual).toBeString();
      for (const variant of others) expect(style).toContain(`[data-variant="${variant}"]`);
    }
  }
  for (const icon of ICON_NAMES) expect(style).toContain(`[data-icon="${icon}"]`);
});

test("everything is in the layer, so that an app always wins", async () => {
  for (const name of ["theme", "icons", "page", "elements", "layout", "buttons", "fields", "choices", "popups", "views", "pickers", "motion"]) {
    const css = (await read(name)).replace(/\/\*[\s\S]*?\*\//g, "").trim();
    let depth = 0;
    const starts = [...css.matchAll(/([^{}]*)\{|\}/g)].flatMap(([brace, start]) => {
      if (brace === "}") return (depth--, []);
      return depth++ === 0 ? [start!.trim()] : [];
    });
    expect(depth).toBe(0);
    expect(starts.filter(start => start !== "@layer harpy-style" && !start.startsWith("@keyframes"))).toEqual([]);
  }
});
