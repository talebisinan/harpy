import { serveApp } from "@harpy/bun";

const server = await serveApp({ directory: import.meta.dir, port: 0 });
console.log(`Open ${server.url}`);
