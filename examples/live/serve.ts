import { serveApp } from "@harpy/bun";
import { startTeam } from "./team.ts";

startTeam({ port: 3001 });
const server = await serveApp({ directory: import.meta.dir });
console.log(`Open ${server.url}`);
