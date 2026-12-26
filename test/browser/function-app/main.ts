import { mount } from "@harpy/harpy";
import { BackgroundUser } from "./background-user.feature.tsx";
import { PageUser } from "./page-user.feature.tsx";

mount(location.hash === "#page" ? PageUser : BackgroundUser, "#app");
