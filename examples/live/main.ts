import { mount, openWebSocket } from "@harpy/harpy";
import type { Task } from "./task.ts";
import { Team } from "./team.feature.tsx";

mount(Team, "#team");

// Page code can listen too. This callback has the whole page, such as its title or a sound to play.
openWebSocket<Task>("ws://localhost:3001", ({ worker, title, status }) => {
  if (status === "done") document.title = `${worker} is done: ${title}`;
});
