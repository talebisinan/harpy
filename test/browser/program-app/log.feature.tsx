import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";

/** Users who may still look, but whose programs may not connect. The test adds to it. */
const demoted: Set<string> = ((globalThis as any).demotedPrograms ??= new Set());

export const Log = runOn.server(
  defineFeature("log")
    .authorize(() => true)
    .state(0)
    .action("note", { description: "Count", inputSchema: z.string(), authorize: user => user?.id === "admin" }, n => n + 1)
    .acceptWebSocket("/log", {
      authorize: user => user !== null && !demoted.has(user.id),
      onOpen: ({ sockets }) => sockets.forEach(socket => socket.send(sockets.size)),
      onClose: ({ sockets }) => sockets.forEach(socket => socket.send(sockets.size)),
    }),
);
