import { serveApp } from "@harpy/bun";

// Stands in for a real sign-in. See examples/accounts for one.
const server = await serveApp({ directory: import.meta.dir, authenticate: () => ({ id: "ann" }) });
console.log(`Open ${server.url}`);
