import { defineFeature, runOn } from "@harpy/harpy";
import { User } from "./user.tsx";

export const BackgroundUser = runOn.background(defineFeature("background-user").render(User));
