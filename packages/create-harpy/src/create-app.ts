import { cp, mkdir, readdir, rename } from "node:fs/promises";
import { basename, join } from "node:path";
import { harpyPackages, type PackageFields } from "./harpy-packages.ts";

const TEMPLATE = join(import.meta.dir, "../template");

/** Writes a new app into `directory` and installs what it needs. */
export async function createApp(directory: string): Promise<void> {
  await requireEmpty(directory);
  const name = packageName(basename(directory));
  await cp(TEMPLATE, directory, { recursive: true });
  // npm leaves files named .gitignore out of packages.
  await rename(join(directory, "gitignore"), join(directory, ".gitignore"));
  await replaceIn(join(directory, "README.md"), "# my-app", `# ${name}`);
  await addPackages(join(directory, "package.json"), name, await harpyPackages(directory));
  const exitCode = await Bun.spawn([process.execPath, "install"], { cwd: directory, stdout: "inherit", stderr: "inherit" }).exited;
  if (exitCode !== 0) throw new Error(`The app is in ${directory}, but its packages could not be installed. Run \`bun install\` there`);
}

async function requireEmpty(directory: string): Promise<void> {
  await mkdir(directory, { recursive: true });
  const existing = (await readdir(directory)).filter(name => name !== ".git");
  if (existing.length > 0) throw new Error(`${directory} is not empty`);
}

/** Package names allow less than folder names. */
function packageName(folder: string): string {
  return folder.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "my-app";
}

async function replaceIn(path: string, old: string, replacement: string): Promise<void> {
  await Bun.write(path, (await Bun.file(path).text()).replace(old, () => replacement));
}

async function addPackages(path: string, name: string, { dependencies, ...fields }: PackageFields): Promise<void> {
  const template = await Bun.file(path).json();
  const all = { ...template, name, dependencies: { ...dependencies, ...template.dependencies }, ...fields };
  await Bun.write(path, `${JSON.stringify(all, null, 2)}\n`);
}
