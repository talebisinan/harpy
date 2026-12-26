import { defineFeature } from "@harpy/harpy";
import { SignUp } from "./sign-up.tsx";

export const BackgroundForm = defineFeature("background-form").render(SignUp);
