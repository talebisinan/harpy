import { serveApp } from "@harpy/bun";

const server = await serveApp({ directory: import.meta.dir, debug: true });
console.log(`People open ${server.url}\nAgents connect to ${new URL("/mcp", server.url)}`);
