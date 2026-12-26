import { serveApp } from "@harpy/bun";

const server = await serveApp({ directory: import.meta.dir });
console.log(`Open ${server.url}`);
