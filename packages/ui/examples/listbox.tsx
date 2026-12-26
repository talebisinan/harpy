import { Listbox } from "@harpy/ui";

export default () => (
  <Listbox.Root value={["email"]} selectionMode="multiple">
    <Listbox.Label>Notify me by</Listbox.Label>
    <Listbox.Content>
      <Listbox.Item value="email">Email</Listbox.Item>
      <Listbox.Item value="phone">Phone</Listbox.Item>
      <Listbox.Item value="post" disabled>Post</Listbox.Item>
    </Listbox.Content>
  </Listbox.Root>
);
