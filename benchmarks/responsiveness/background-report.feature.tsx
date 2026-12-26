import { defineFeature } from "@harpy/harpy";
import { Report } from "./report.tsx";

export const BackgroundReport = defineFeature("background-report").render(() => <Report />);
