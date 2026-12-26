import { defineFeature, runOn } from "@harpy/harpy";
import { User } from "./user.tsx";

export const PageUser = runOn.page(defineFeature("page-user").render(User));
