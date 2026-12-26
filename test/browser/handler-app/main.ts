import { mount } from "@harpy/harpy";
import { About, Count, Home } from "./pages.feature.tsx";
import { Pointer } from "./pointer.feature.tsx";

mount(Count, "#count");
mount(Pointer, "#pointer");
mount([Home, About], "#main");
