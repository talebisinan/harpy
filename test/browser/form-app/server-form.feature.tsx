import { defineFeature, runOn } from "@harpy/harpy";
import { SignUp } from "./sign-up.tsx";

export const ServerForm = runOn.server(defineFeature("server-form").render(SignUp));
