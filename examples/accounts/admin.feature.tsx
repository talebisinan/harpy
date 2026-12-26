import { defineFeature, runOn } from "@harpy/harpy";

export const Admin = runOn.server(
  defineFeature("admin")
    .authorize(user => user?.role === "admin")
    .render(() => <p>Only admins see this.</p>),
);
