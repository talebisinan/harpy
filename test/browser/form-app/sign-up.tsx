import { createState, type Send } from "@harpy/harpy";
import { Accounts } from "./accounts.feature.tsx";

export function SignUp({ send }: { send: Send }) {
  const errors = createState<Readonly<Record<string, string>>>({});
  const status = createState("");
  return (
    <form
      onSubmit={async ({ formData }) => {
        const outcome = await send(Accounts, "create", formData);
        status.set(outcome.status);
        errors.set(outcome.status === "refused" ? (outcome.fieldErrors ?? {}) : {});
      }}
    >
      <input name="email" required />
      <input name="age" type="number" value="17" />
      <label><input type="checkbox" name="topics" /></label>
      <input type="hidden" name="topics" value="news" />
      <button name="plan" value="free">Free</button>
      <button name="plan" value="paid">Paid</button>
      <p class="errors">{() => JSON.stringify(errors())}</p>
      <p class="status">{status}</p>
    </form>
  );
}
