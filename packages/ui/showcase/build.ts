/**
 * Writes the page with every component as one file that opens without a server:
 *
 *     bun run showcase                 the default style
 *     bun run showcase my-theme.css    the same with your styles on top
 */
import type { BunPlugin } from "bun";
import { joinStyles } from "../../bun/src/styles.ts";
import reference from "../reference/index.json";
import { LOOKS } from "../scripts/additions.ts";
import { elementGroups } from "../src/elements.ts";
import type { Entry, Option, PartToStyle } from "harpy:examples";
import { GROUPS } from "./groups.ts";

const root = `${import.meta.dir}/..`;
const themes = Bun.argv.slice(2);
const target = `${import.meta.dir}/index.html`;

type EntryData = Omit<Entry, "examples">;
const summaries = new Map<string, EntryData>();
for (const { name, scope, summary, parts, props } of reference) {
  summaries.set(scope, {
    id: scope, title: name, summary,
    parts: parts.map(({ name: part, selector, attributes, variables }): PartToStyle => ({
      name: `${name}.${part}`,
      selector,
      states: [...(part === "Root" ? Object.entries(LOOKS[scope] ?? {}) : []), ...Object.entries(attributes), ...Object.entries(variables)] as [string, string][],
    })),
    options: Object.entries(props as Record<string, { type: string; description: string; defaultValue?: string | null }>).map(
      ([option, { type, description, defaultValue }]): Option => ({ name: option, type, meaning: description, initially: defaultValue ?? "" })),
  });
}
for (const { name, summary, parts } of elementGroups) {
  const id = name.replace(/\B[A-Z]/g, letter => `-${letter}`).toLowerCase();
  summaries.set(id, {
    id, title: name, summary,
    parts: Object.entries(parts).map(([part, { name: ui, options }]): PartToStyle => ({
      name: part === "" ? name : `${name}.${part}`,
      selector: `[data-ui="${ui}"]`,
      states: Object.entries(options).map(([option, values]) =>
        values === "number" ? [`--${option}`, "a number"] : [`data-${option}`, values === "boolean" ? "present when on" : values.join(", ")]),
    })),
    options: [],
  });
}

/** Everything about the examples that is read from files. */
async function writeExamples(): Promise<string> {
  const imports: string[] = [];
  const groups = await Promise.all(Object.entries(GROUPS).map(async ([name, entries]) => {
    const written = await Promise.all(entries.map(async files => {
      const entry = summaries.get(files[0]);
      if (entry === undefined) throw new Error(`Nothing describes ${files[0]}`);
      const examples = await Promise.all(files.map(async file => {
        const local = `example_${file.replaceAll("-", "_")}`;
        imports.push(`import ${local} from ${JSON.stringify(`${root}/examples/${file}.tsx`)};`);
        const code = (await Bun.file(`${root}/examples/${file}.tsx`).text()).trim();
        return `{ Example: ${local}, code: ${JSON.stringify(code)} }`;
      }));
      return `{ ...${JSON.stringify(entry)}, examples: [${examples.join(", ")}] }`;
    }));
    return `{ name: ${JSON.stringify(name)}, entries: [${written.join(",\n")}] }`;
  }));
  const theme = await Bun.file(`${root}/src/style/theme.css`).text();
  const defaults = theme.slice(0, theme.indexOf("@media")).matchAll(/(--ui-[\w-]+): ([^;]+);/g);
  const variables = [...defaults].map(([, name, value]) => ({ name, value }));
  return `${imports.join("\n")}\nexport const variables = ${JSON.stringify(variables)};\nexport const groups = [${groups.join(",\n")}];`;
}

const examples: BunPlugin = {
  name: "harpy-examples",
  setup(build) {
    build.onResolve({ filter: /^harpy:examples$/ }, () => ({ path: "examples", namespace: "harpy" }));
    build.onLoad({ filter: /.*/, namespace: "harpy" }, async () => ({ contents: await writeExamples(), loader: "ts", resolveDir: root }));
  },
};

const result = await Bun.build({ entrypoints: [`${import.meta.dir}/main.tsx`], target: "browser", minify: true, plugins: [examples], define: { "process.env.NODE_ENV": '"production"' } });
const script = (await result.outputs[0]!.text()).replaceAll("</script", "<\\/script");
const styles = await joinStyles([`${root}/src/style.css`, `${import.meta.dir}/page.css`, ...themes.map(path => Bun.resolveSync(path.startsWith("/") ? path : `./${path}`, process.cwd()))]);

await Bun.write(target, `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Harpy components</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
${styles}
    </style>
  </head>
  <body>
    <script type="module">${script}</script>
  </body>
</html>
`);
console.log(`${target}, ${Math.round(Bun.file(target).size / 1024)} KB`);
