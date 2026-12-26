import { mount } from "@harpy/harpy";
import { Mine } from "./mine.feature.tsx";
import { Shapes } from "./shapes.feature.tsx";
import { Slow } from "./slow.feature.tsx";

mount(Shapes, "#shapes");
mount(Mine, "#mine");
mount(Slow, "#slow");
