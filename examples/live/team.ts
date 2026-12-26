import type { Task } from "./task.ts";

const WORK: readonly (readonly [worker: string, title: string])[] = [
  ["Ada", "Fix the kitchen tap"],
  ["Ben", "Change a lock"],
  ["Chloe", "Paint the hallway"],
  ["Dan", "Repair the heating"],
];

/** Stands in for the program of a repair company. It says over a WebSocket what its workers do, and takes tasks. */
export function startTeam({ port = 0, pace = 1500 }: { readonly port?: number; readonly pace?: number } = {}) {
  const tasks = new Map<string, Task>();
  let count = 0;
  const announce = (task: Task) => {
    tasks.set(task.id, task);
    server.publish("tasks", JSON.stringify(task));
  };
  const begin = (worker: string, title: string) => {
    const task: Task = { id: `task-${++count}`, worker, title, status: "working" };
    announce(task);
    setTimeout(() => announce({ ...task, status: "done" }), pace * 2);
  };
  const server = Bun.serve({
    port,
    hostname: "localhost",
    fetch: (request, server) => (server.upgrade(request) ? undefined : new Response("Expected a WebSocket", { status: 400 })),
    websocket: {
      open(socket) {
        socket.subscribe("tasks");
        // Whoever comes back after a break gets what they missed.
        for (const task of tasks.values()) socket.send(JSON.stringify(task));
      },
      message: (_, title) => begin("Eve", String(title)),
    },
  });
  const timer = setInterval(() => {
    const next = WORK[count];
    if (next !== undefined) begin(...next);
  }, pace);
  return {
    port: server.port!,
    async stop() {
      clearInterval(timer);
      await server.stop(true);
    },
  };
}
