/**
 * Packs every package for a release on GitHub:
 *
 *   bun scripts/pack.ts <new folder>
 *   gh release create v<version> <new folder>/*.tgz
 *
 * Harpy isn't on npm, so the packages name each other by the address of their file in the release.
 */
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const RELEASES = "https://github.com/talebisinan/harpy/releases/download";
const root = join(import.meta.dir, "..");
const packages = join(root, "packages");
const [to] = process.argv.slice(2);
if (to === undefined) throw new Error("Say where to put them: bun scripts/pack.ts <new folder>");
const target = resolve(to);
await mkdir(target, { recursive: true });

const manifests = new Map<string, any>();
for (const folder of (await readdir(packages)).sort()) manifests.set(folder, await Bun.file(join(packages, folder, "package.json")).json());
const versions = new Map([...manifests.values()].map((manifest) => [manifest.name as string, manifest.version as string]));
if (new Set(versions.values()).size !== 1) throw new Error("The packages have different versions.");

/** The name that `bun pm pack` gives the file. */
const fileOf = (name: string): string => `${name.replace("@", "").replace("/", "-")}-${versions.get(name)}.tgz`;

const copies = await mkdtemp(join(tmpdir(), "harpy-pack-"));
try {
  // The package harpy takes the README and the docs from there.
  for (const entry of ["README.md", "docs"]) await cp(join(root, entry), join(copies, entry), { recursive: true });
  for (const [folder, manifest] of manifests) {
    const copy = join(copies, "packages", folder);
    await cp(join(packages, folder), copy, { recursive: true, filter: (path) => !/[\\/](node_modules|test)$/.test(path) });
    await cp(join(root, "LICENSE"), join(copy, "LICENSE"));
    for (const name of Object.keys(manifest.dependencies ?? {})) {
      if (versions.has(name)) manifest.dependencies[name] = `${RELEASES}/v${versions.get(name)}/${fileOf(name)}`;
    }
    delete manifest.devDependencies;
    await Bun.write(join(copy, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    const packed = Bun.spawnSync([process.execPath, "pm", "pack", "--quiet", "--destination", target], { cwd: copy, stderr: "pipe" });
    if (packed.exitCode !== 0) throw new Error(`${manifest.name}: ${packed.stderr}`);
    console.log(fileOf(manifest.name));
  }
} finally {
  await rm(copies, { recursive: true, force: true });
}
