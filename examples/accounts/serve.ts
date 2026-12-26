import { serveApp } from "@harpy/bun";
import { addAccount, authenticate, routes } from "./accounts.ts";

await addAccount("ann", "admin", "ann");
await addAccount("ben", "member", "ben");

const server = await serveApp({ directory: import.meta.dir, authenticate, routes });
console.log(`Open ${server.url} and sign in as ann or ben, with the name as the password`);
