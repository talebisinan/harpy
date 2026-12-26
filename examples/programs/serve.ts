import { serveApp } from "@harpy/bun";
import { authenticate } from "./sign-in.ts";

const server = await serveApp({ directory: import.meta.dir, port: Number(process.env.PORT ?? 3000), authenticate });
const address = new URL("/team", server.url).href.replace("http", "ws");
console.log(`Open ${server.url}, and start workers with: bun examples/programs/worker.ts ${address} Ada`);
