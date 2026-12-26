import { test } from "bun:test";
import { createState } from "@harpy/harpy";
import { Dialog, Menu, Tabs } from "@harpy/ui";

/** Checked by the type checker. A line that stops being an error fails the build. */
export const mistakes = () => [
  // @ts-expect-error A tab needs a value.
  <Tabs.Trigger>Account</Tabs.Trigger>,
  // @ts-expect-error The value of tabs is one string.
  <Tabs.Root value={["account"]} />,
  // @ts-expect-error The handler is called onValueChange.
  <Tabs.Root onValueChanged={() => {}} />,
  // @ts-expect-error A dialog has no box of its own, so it cannot have a class.
  <Dialog.Root class="dialog" />,
  // @ts-expect-error There is no such part.
  <Menu.Button />,
];

export const correct = () => {
  const tab = createState("account");
  return (
    <Tabs.Root value={tab} onValueChange={({ value }) => tab.set(value)} class="tabs">
      <Tabs.Trigger as="a" href="#account" value="account" data-analytics="tab" onClick={({ button }) => button} />
    </Tabs.Root>
  );
};

test("types are checked by the type checker", () => {});
