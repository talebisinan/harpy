#!/usr/bin/env bun
import { relative, resolve } from "node:path";
import { createApp } from "./create-app.ts";

const [target] = process.argv.slice(2);
if (target === undefined || target.startsWith("-")) {
  console.error("Say where the app should go, such as: bun create harpy my-app");
  process.exit(1);
}

const directory = resolve(target);
try {
  await createApp(directory);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
console.log(`
Your app is ready:

  cd ${relative(process.cwd(), directory) || "."}
  bun run dev
`);
