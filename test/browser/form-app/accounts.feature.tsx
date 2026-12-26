import { defineFeature, For, Refused, runOn } from "@harpy/harpy";
import { z } from "zod";

const Account = z.object({
  email: z.string().includes("@", "This is not an address"),
  age: z.coerce.number().min(18, "You have to be 18"),
  topics: z.array(z.string()).min(2, "Choose two"),
  plan: z.string(),
});
type Account = z.infer<typeof Account>;

export const Accounts = runOn.server(
  defineFeature("accounts")
    .state([] as readonly Account[])
    .action("create", { description: "Create an account", inputSchema: Account }, (accounts, account) => {
      if (accounts.some(({ email }) => email === account.email)) {
        throw new Refused("There is such an account", { fieldErrors: { email: "Taken" } });
      }
      return [...accounts, account];
    })
    .render(({ state }) => (
      <For each={state} key={account => account.email}>{account => <p class="account">{() => JSON.stringify(account())}</p>}</For>
    )),
);
