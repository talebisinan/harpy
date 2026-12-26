import { mount } from "@harpy/harpy";
import { PageList } from "./page-list.feature.tsx";
import { ServerList } from "./server-list.feature.tsx";
import { TaskForm } from "./task-form.feature.tsx";
import { Tasks } from "./tasks.feature.tsx";
import { BackgroundList } from "./background-list.feature.tsx";

const at = (id: string) => document.querySelector(`#${id}`)!;

mount(PageList, at("page"));
mount(BackgroundList, at("background"));
mount(ServerList, at("server"));
mount(TaskForm, at("task-form"));
mount(Tasks, at("tasks"));
