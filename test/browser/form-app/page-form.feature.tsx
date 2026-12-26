import { defineFeature, runOn } from "@harpy/harpy";
import { SignUp } from "./sign-up.tsx";

export const PageForm = runOn.page(defineFeature("page-form").render(SignUp));
