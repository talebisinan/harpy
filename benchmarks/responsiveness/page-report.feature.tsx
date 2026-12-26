import { defineFeature, runOn } from "@harpy/harpy";
import { Report } from "./report.tsx";

export const PageReport = runOn.page(defineFeature("page-report").render(() => <Report />));
