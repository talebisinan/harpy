import type { User } from "@harpy/harpy";

/** What the programs of the team prove themselves with. A real app keeps it out of its code. */
export const TOKEN = process.env.TEAM_TOKEN ?? "only-for-this-example";
const TEAM: User = { id: "team" };

export function authenticate(request: Request): User | null {
  return request.headers.get("authorization") === `Bearer ${TOKEN}` ? TEAM : null;
}

export function isTeam(user: User | null): boolean {
  return user?.id === TEAM.id;
}
