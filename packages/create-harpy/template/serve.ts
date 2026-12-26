import { serveApp } from "@harpy/bun";

const server = await serveApp({ directory: import.meta.dir, port: Number(process.env["PORT"] ?? 3000) });
console.log(`Open ${server.url}`);
