import { readdir } from "node:fs/promises";
import { join } from "node:path";

/** Every folder of an app, itself included. Installed packages and hidden folders are not part of it. */
export async function foldersIn(directory: string): Promise<string[]> {
  return (await walk(directory)).folders;
}

export async function filesIn(directory: string): Promise<string[]> {
  return (await walk(directory)).files;
}

async function walk(directory: string): Promise<{ readonly folders: string[]; readonly files: string[] }> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = entries.filter(entry => entry.isFile()).map(({ name }) => join(directory, name));
  const inside = entries.filter(entry => entry.isDirectory() && entry.name !== "node_modules" && !entry.name.startsWith("."));
  const below = await Promise.all(inside.map(({ name }) => walk(join(directory, name))));
  return {
    folders: [directory, ...below.flatMap(({ folders }) => folders)],
    files: [...files, ...below.flatMap(({ files }) => files)],
  };
}
