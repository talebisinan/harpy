import { mount } from "@harpy/harpy";
import { List } from "./page.feature.tsx";
import { Long, NewTask, Start, Task } from "./background.feature.tsx";
import { Shared } from "./both.feature.tsx";
import { Find, Secret, Slow } from "./server.feature.tsx";

mount(List, "#list");
// In an order that must not matter.
mount([Task, Start, Find, Secret, Slow, NewTask, Long, Shared], "#main");
