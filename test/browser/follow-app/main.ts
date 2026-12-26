import { mount } from "@harpy/harpy";
import { Summary } from "./both.feature.tsx";
import { Count, Detail, Home, Menu, Status } from "./followers.feature.tsx";
import { Chart, Late, Pointer, Tool } from "./page.feature.tsx";
import { Guard, OrderCount, Peek, Stranded } from "./server.feature.tsx";
import { Books } from "./books.feature.tsx";
import { LineCount, PeekBoard, Seeker, Tally, UsesTool, Wrong } from "./wrong.feature.tsx";

// In this order, the books, the menu and the first page each get a thread of their own on a computer that has several.
mount(Books, "#books");
mount(Menu, "#menu");
mount([Home, Detail, Late, Tool, Guard, Summary, Tally, OrderCount, Peek, PeekBoard, Wrong, Stranded, LineCount, UsesTool, Seeker], "#main");
mount(Menu, "#footer", { showLastScreen: true });
mount(Chart, "#chart");
mount(Pointer, "#pointer");
mount(Status, "#status");
mount(Count, "#count");
