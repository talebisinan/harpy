import { mount } from "@harpy/harpy";
import { BackgroundReport } from "./background-report.feature.tsx";
import { PageReport } from "./page-report.feature.tsx";

mount(PageReport, "#page");
mount(BackgroundReport, "#background");
