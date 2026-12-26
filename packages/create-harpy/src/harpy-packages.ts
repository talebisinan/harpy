import { mkdir } from "node:fs/promises";
import { join } from "node:path";

/** What an app imports itself. */
const DIRECT = ["@harpy/bun", "@harpy/harpy", "@harpy/ui"];
/** Everything else that these need. */
const INDIRECT = ["@harpy/bridge", "@harpy/debug", "@harpy/dom", "@harpy/jsx", "@harpy/protocol", "@harpy/reactive"];
const WORKSPACE = join(import.meta.dir, "../..");
const FOLDER = "harpy-packages";

/** Fields for the `package.json` of an app. */
export interface PackageFields {
  readonly dependencies: Readonly<Record<string, string>>;
  readonly overrides?: Readonly<Record<string, string>>;
}

/**
 * Says where the app gets Harpy from. As long as Harpy is not published, its packages are put into the
 * app itself, so that the app keeps working without this checkout.
 */
export async function harpyPackages(directory: string): Promise<PackageFields> {
  const folder = join(directory, FOLDER);
  await mkdir(folder);
  const files = await Promise.all([...DIRECT, ...INDIRECT].map(async name => [name, `file:./${FOLDER}/${await pack(name, folder)}`] as const));
  return {
    dependencies: Object.fromEntries(files.slice(0, DIRECT.length)),
    // The packages ask for each other by version, which only a registry could answer.
    overrides: Object.fromEntries(files),
  };
}

/** Returns the name of the new file. */
async function pack(name: string, folder: string): Promise<string> {
  const source = join(WORKSPACE, name.replace("@harpy/", ""));
  const output = await Bun.$`${process.execPath} pm pack --quiet --destination ${folder}`.cwd(source).quiet().text();
  return output.trim().split(/[\\/]/).at(-1)!;
}
