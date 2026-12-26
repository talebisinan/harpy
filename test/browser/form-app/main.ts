import { mount } from "@harpy/harpy";
import { Accounts } from "./accounts.feature.tsx";
import { BackgroundForm } from "./background-form.feature.tsx";
import { PageForm } from "./page-form.feature.tsx";
import { ServerForm } from "./server-form.feature.tsx";

const forms = { page: PageForm, background: BackgroundForm, server: ServerForm };
mount(Accounts, "#accounts");
mount(forms[location.hash.slice(1) as keyof typeof forms], "#form");
