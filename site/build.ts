/**
 * Makes the website from README.md, docs/ and the showcase: `bun run site [new or old output folder]`.
 * Every address in it is relative, so it works under any path. A link or an image that leads nowhere is an error.
 */
import { existsSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import { buildForBrowser } from "../packages/bun/src/build.ts";
import { findFeatureFiles } from "../packages/bun/src/feature-files.ts";

const ROOT = join(import.meta.dir, "..");
const OUT = resolve(Bun.argv[2] ?? join(import.meta.dir, "dist"));
const REPOSITORY = "https://github.com/talebisinan/harpy";

interface Page {
  /** From the root of the repository. */
  readonly source: string;
  /** From the root of the site. */
  readonly out: string;
}

const read = (path: string) => Bun.file(join(ROOT, path)).text();
const toHtml = (text: string) =>
  text.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fromHtml = (html: string) =>
  html.replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[name as string]!);

const guides = readdirSync(join(ROOT, "docs")).filter(name => name.endsWith(".md")).sort();
const pages: readonly Page[] = [
  { source: "README.md", out: "index.html" },
  ...guides.map(name => ({
    source: `docs/${name}`,
    out: name === "README.md" ? "docs/index.html" : `docs/${name.slice(0, -3)}.html`,
  })),
  { source: "site/showcase.md", out: "showcase/index.html" },
];

const problems: string[] = [];
const wanted: { readonly from: string; readonly out: string; readonly anchor: string }[] = [];

/** The address of one file of the site, as seen from another. */
const between = (from: string, to: string) => posix.relative(posix.dirname(from), to);

/** Where a link in the repository leads on the site, or on GitHub if the site doesn't have it. */
function resolveLink(page: Page, href: string): string {
  if (/^(https?|mailto):/.test(href)) return href;
  const [path = "", anchor = ""] = href.split("#");
  // The showcase names the pages that are built beside it.
  if (path === "components.html") return href;
  const written = path === "" ? page.source : posix.join(posix.dirname(page.source), path).replace(/\/$/, "");
  // A folder of guides stands for its overview.
  const target = written === "docs" ? "docs/README.md" : written;
  const other = pages.find(({ source }) => source === target);
  if (other !== undefined) {
    if (anchor !== "") wanted.push({ from: page.source, out: other.out, anchor });
    return `${path === "" ? "" : between(page.out, other.out)}${anchor && `#${anchor}`}`;
  }
  if (!existsSync(join(ROOT, target))) problems.push(`${page.source}: there is no ${href}`);
  return `${REPOSITORY}/blob/main/${target}${anchor && `#${anchor}`}`;
}

/** The pictures that pages show, which the site has in the same places as the repository. */
const images = new Set<string>();

/** The address of a picture on the site. Those of the repository are copied there. */
function resolveImage(page: Page, src: string): string {
  if (/^([a-z][\w+.-]*:|\/\/)/i.test(src)) return src;
  const path = decodeURIComponent(src.split(/[?#]/)[0]!);
  // As on GitHub, a path that starts with a slash is from the root of the repository.
  const file = posix.join(path.startsWith("/") ? "." : posix.dirname(page.source), path);
  if (file.startsWith("../") || !statSync(join(ROOT, file), { throwIfNoEntry: false })?.isFile()) {
    problems.push(`${page.source}: there is no image ${src}`);
    return src;
  }
  images.add(file);
  // Joined, so that the start page, which is at the root of the site, gets no leading slash.
  return posix.join(between(page.out, "."), ...file.split("/").map(encodeURIComponent));
}

/** Resolves the addresses of images, written in Markdown or in HTML. */
function resolveImages(page: Page, html: string): string {
  const rewrite = (attribute: "src" | "srcset") => ({
    element(element: HTMLRewriterTypes.Element) {
      const value = element.getAttribute(attribute);
      if (value === null) return;
      // A `srcset` lists addresses, each with an optional size.
      const resolve = (entry: string) => entry.trim().replace(/^\S+/, src => resolveImage(page, fromHtml(src)));
      element.setAttribute(attribute, attribute === "src" ? resolveImage(page, fromHtml(value)) : value.split(/,\s+/).map(resolve).join(", "));
    },
  });
  return new HTMLRewriter().on("img", rewrite("src")).on("img, source", rewrite("srcset")).transform(html);
}

/** Puts code from files of the repository where `<!-- include path -->` stands, so that it is not kept twice. */
async function include(markdown: string): Promise<string> {
  const marks = [...markdown.matchAll(/<!-- include ([^\s#]+)(?:#([\w-]+))? -->/g)];
  for (const [mark, path, section] of marks) {
    let block: string;
    if (section === undefined) {
      block = `\`\`\`${path!.split(".").at(-1)}\n${(await read(path!)).trimEnd()}\n\`\`\``;
    } else {
      // The first code under the heading with this anchor.
      const parts = (await read(path!)).split(/^(?=#{2,3} )/m);
      const part = parts.find(text => Bun.markdown.html(text.split("\n")[0]!, { headings: { ids: true } }).includes(`id="${section}"`));
      const found = part && /^```\w*\n[\s\S]*?^```$/m.exec(part)?.[0];
      if (!found) throw new Error(`There is no code in ${path}#${section}`);
      block = found;
    }
    markdown = markdown.replace(mark, () => block);
  }
  return markdown;
}

function render(page: Page, markdown: string): string {
  const html = Bun.markdown
    .html(markdown, { headings: { ids: true } })
    // Long code and wide tables scroll, also with the keyboard.
    .replace(/<pre>/g, '<pre tabindex="0">')
    .replace(/<table>[\s\S]*?<\/table>/g, table => `<div class="table" tabindex="0">${table}</div>`)
    .replace(/<a href="([^"]*)"/g, (_, href) => `<a href="${toHtml(resolveLink(page, fromHtml(href)))}"`);
  return resolveImages(page, html);
}

const titleOf = (markdown: string) => /^# (.+)$/m.exec(markdown)![1]!.replaceAll("`", "");
const titles = new Map(await Promise.all(pages.map(async ({ source }) => [source, titleOf(await read(source))] as const)));

/** The guides in the groups and the order of docs/README.md. Guides that it doesn't name come last. */
async function navigation(): Promise<readonly (readonly [group: string, pages: readonly Page[]])[]> {
  const left = new Map(pages.filter(({ source }) => source.startsWith("docs/")).map(page => [page.source, page]));
  const overview = left.get("docs/README.md")!;
  left.delete(overview.source);
  const groups = (await read(overview.source)).split(/^(?=## |New here)/m).slice(1).map(section => {
    const heading = /^## (.+)$/m.exec(section)?.[1] ?? "Start";
    const named = [...section.matchAll(/\]\(([\w-]+\.md)/g)].flatMap(([, name]) => {
      const page = left.get(`docs/${name}`);
      left.delete(`docs/${name}`);
      return page ? [page] : [];
    });
    return [heading, named] as const;
  });
  return [["Documentation", [overview]], ...groups, ["More", [...left.values()]]];
}

const groups = await navigation();

function layout(page: Page, body: string, extra: { readonly head?: string; readonly end?: string } = {}): string {
  const to = (out: string) => between(page.out, out);
  const current = (is: boolean) => (is ? ' aria-current="page"' : "");
  const isGuide = page.source.startsWith("docs/");
  const side = !isGuide ? "" : `<nav class="side" aria-label="Documentation">${groups
    .filter(([, list]) => list.length > 0)
    .map(([group, list]) => `<h2>${group}</h2><ul>${list
      .map(other => `<li><a href="${to(other.out)}"${current(other === page)}>${toHtml(titles.get(other.source)!)}</a></li>`)
      .join("")}</ul>`)
    .join("")}</nav>`;
  const title = page.out === "index.html" ? "Harpy" : `${toHtml(titles.get(page.source)!)} · Harpy`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="${to("style.css")}">${extra.head ?? ""}
</head>
<body>
<header>
<a class="brand" href="${to("index.html")}">Harpy</a>
<nav aria-label="Site">
<a href="${to("docs/index.html")}"${current(isGuide)}>Docs</a>
<a href="${to("showcase/index.html")}"${current(page.out.startsWith("showcase/"))}>Showcase</a>
<a href="${REPOSITORY}">GitHub</a>
</nav>
</header>
<div class="columns${isGuide ? " guide" : ""}">
<main>
${body}
</main>
${side}
</div>${extra.end ?? ""}
</body>
</html>
`;
}

/** The feature of the showcase, built as Harpy builds an app, with its files beside the page. */
async function buildDemo() {
  const directory = join(import.meta.dir, "demo");
  const { html, pageScript, workerScript } = await buildForBrowser(directory, await findFeatureFiles(directory));
  // A server has these under /harpy/. The page looks for them beside itself.
  const script = pageScript.replace(/(["'`])\/harpy\/worker\.js\1/g, "$1./worker.js$1");
  if (script === pageScript) throw new Error("The page's code no longer names /harpy/worker.js");
  return { html, files: { "page.js": script, "worker.js": workerScript } };
}

/** The showcase of `@harpy/ui`, as `bun run showcase` makes it, with a way back to the site. */
async function components(): Promise<string> {
  const script = join(ROOT, "packages/ui/showcase/build.ts");
  const built = Bun.spawnSync([process.execPath, script], { cwd: ROOT, stderr: "pipe" });
  if (built.exitCode !== 0) throw new Error(`The component showcase did not build: ${built.stderr}`);
  const html = await read("packages/ui/showcase/index.html");
  const back = `<p style="margin:0;padding:0.5rem 1rem"><a href="index.html">← Harpy showcase</a></p>`;
  // The avatar example names a picture at the root of a server. The site brings a drawn one along.
  return html.replace("<body>", () => `<body>\n    ${back}`).replaceAll("/ada.jpg", "ada.svg");
}

const demo = await buildDemo();
const outputs = await Promise.all(pages.map(async page => {
  const isShowcase = page.out === "showcase/index.html";
  const body = render(page, await include(await read(page.source)));
  if (!isShowcase) return { page, html: layout(page, body) };
  return {
    page,
    html: layout(page, body.replace("<!-- demo -->", () => demo.html), { end: '\n<script type="module" src="page.js"></script>' }),
  };
}));

const ids = new Map(outputs.map(({ page, html }) => [page.out, new Set([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id))]));
for (const { from, out, anchor } of wanted) {
  if (!ids.get(out)!.has(anchor)) problems.push(`${from}: ${out} has no #${anchor}`);
}
if (problems.length > 0) {
  console.error([...new Set(problems)].join("\n"));
  process.exit(1);
}

const showcase = await components();
const listed = (folder: string): readonly string[] => {
  try {
    return readdirSync(folder);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
};
// Only a folder that an earlier build made may be replaced.
const isForeign = () => listed(OUT).length > 0 && !existsSync(join(OUT, "showcase/components.html"));
// Another build may put its folder there between the two looks, so one that seems foreign is looked at again.
if (isForeign() && isForeign()) throw new Error(`${OUT} has other files in it. Name an empty folder`);

// The site is written beside the folder and then moved there, so the folder never has only a part of it,
// also when a build stops or another one runs at the same time.
const written = `${OUT}.new-${process.pid}`;
const replaced = `${OUT}.old-${process.pid}`;
rmSync(written, { recursive: true, force: true });
await Promise.all([
  ...outputs.map(({ page, html }) => Bun.write(join(written, page.out), html)),
  ...[...images].map(file => Bun.write(join(written, file), Bun.file(join(ROOT, file)))),
  ...Object.entries(demo.files).map(([name, text]) => Bun.write(join(written, "showcase", name), text)),
  Bun.write(join(written, "showcase/components.html"), showcase),
  Bun.write(join(written, "showcase/ada.svg"), Bun.file(join(import.meta.dir, "ada.svg"))),
  Bun.write(join(written, "style.css"), Bun.file(join(import.meta.dir, "style.css"))),
]);
for (;;) {
  rmSync(replaced, { recursive: true, force: true });
  try {
    renameSync(OUT, replaced);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  try {
    renameSync(written, OUT);
    break;
  } catch (error) {
    // Another build was quicker. This one takes its place in turn.
    if (!["ENOTEMPTY", "EEXIST"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
  }
}
rmSync(replaced, { recursive: true, force: true });
console.log(`${outputs.length + 1} pages in ${OUT}`);
