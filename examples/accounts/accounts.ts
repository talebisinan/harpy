import type { User } from "@harpy/harpy";
import { Database } from "bun:sqlite";

declare module "@harpy/harpy" {
  interface User {
    readonly role?: "admin" | "member";
  }
}

const COOKIE = "session";

const db = new Database(":memory:");
db.run("CREATE TABLE account (id TEXT PRIMARY KEY, role TEXT NOT NULL, password_hash TEXT NOT NULL)");
db.run("CREATE TABLE sign_in (token TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES account (id))");

export async function addAccount(id: string, role: "admin" | "member", password: string): Promise<void> {
  db.run("INSERT INTO account VALUES (?, ?, ?)", [id, role, await Bun.password.hash(password)]);
}

export function changeRole(id: string, role: "admin" | "member"): void {
  db.run("UPDATE account SET role = ? WHERE id = ?", [role, id]);
}

/** Returns a token that proves the sign-in, or null if the password is wrong. */
export async function signIn(id: string, password: string): Promise<string | null> {
  const account = db.query<{ hash: string }, [string]>("SELECT password_hash AS hash FROM account WHERE id = ?").get(id);
  if (account === null || !(await Bun.password.verify(password, account.hash))) return null;
  const token = crypto.randomUUID();
  db.run("INSERT INTO sign_in VALUES (?, ?)", [token, id]);
  return token;
}

/** Browsers send the token as a cookie, agents as `Authorization: Bearer <token>`. */
export function authenticate(request: Request): User | null {
  const token = readToken(request);
  if (token === null) return null;
  return db
    .query<User, [string]>("SELECT id, role FROM account JOIN sign_in ON account_id = id WHERE token = ?")
    .get(token);
}

export const routes = {
  "/sign-in": async (request: Request) => {
    if (request.method !== "POST") return new Response("Use POST", { status: 405 });
    const form = await request.formData();
    const token = await signIn(String(form.get("name")), String(form.get("password")));
    if (token === null) return new Response("Wrong name or password", { status: 401 });
    // Add `Secure` once the app is served over HTTPS.
    return backToPage(`${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/`);
  },
  "/sign-out": (request: Request) => {
    if (request.method !== "POST") return new Response("Use POST", { status: 405 });
    db.run("DELETE FROM sign_in WHERE token = ?", [readToken(request)]);
    return backToPage(`${COOKIE}=; Max-Age=0; Path=/`);
  },
};

function readToken(request: Request): string | null {
  const [, bearer] = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "") ?? [];
  return bearer ?? new Bun.CookieMap(request.headers.get("cookie") ?? "").get(COOKIE);
}

function backToPage(cookie: string): Response {
  return new Response(null, { status: 303, headers: { location: "/", "set-cookie": cookie } });
}
