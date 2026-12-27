/**
 * Writes harpy, harpy-background and harpy-tagged (harpy with tagged-table.tsx) into a checkout of js-framework-benchmark:
 *
 *   bun benchmarks/js-framework-benchmark/build.ts <checkout> [suffix]
 */
import { mkdir } from "node:fs/promises";
import { buildApp } from "../../packages/bun/src/build.ts";

const [checkout, suffix = ""] = process.argv.slice(2);
if (checkout === undefined) throw new Error("Usage: build.ts <js-framework-benchmark checkout> [suffix]");

/** `directory` holds only what the version needs, so that the download has no code for features it does not have. */
async function write(name: string, directory: string, inBackground: boolean): Promise<void> {
  const target = `${checkout}/frameworks/keyed/${name}${suffix}`;
  await mkdir(`${target}/dist`, { recursive: true });
  const app = await buildApp(`${import.meta.dir}/${directory}`);
  await Bun.write(`${target}/dist/main.js`, app.pageScript.replace("/harpy/worker.js", "dist/worker.js"));
  if (inBackground) await Bun.write(`${target}/dist/worker.js`, app.workerScript);
  await Bun.write(`${target}/index.html`, page(name));
  const manifest = {
    name: `js-framework-benchmark-${name}${suffix}`,
    version: "0.0.0",
    private: true,
    scripts: { "build-prod": "exit 0" },
    "js-framework-benchmark": { frameworkVersion: "0.0.0", language: "TypeScript" },
  };
  await Bun.write(`${target}/package.json`, JSON.stringify(manifest, null, 2));
  await Bun.write(`${target}/package-lock.json`, JSON.stringify({ name: manifest.name, version: "0.0.0", lockfileVersion: 3, packages: {} }));
}

function page(title: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>${title}</title>
  <link href="/css/currentStyle.css" rel="stylesheet"/>
</head>
<body>
<div id="main"></div>
<script type="module" src="dist/main.js"></script>
</body>
</html>
`;
}

await write("harpy", "page", false);
await write("harpy-background", "background", true);
await write("harpy-tagged", "tagged", false);
