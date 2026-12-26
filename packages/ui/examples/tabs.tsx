import { Tabs } from "@harpy/ui";

export default () => (
  <Tabs.Root value="account">
    <Tabs.List>
      <Tabs.Trigger value="account">Account</Tabs.Trigger>
      <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
      <Tabs.Trigger value="team" disabled>Team</Tabs.Trigger>
      <Tabs.Indicator />
    </Tabs.List>
    <Tabs.Content value="account">Your account</Tabs.Content>
    <Tabs.Content value="billing">Your bills</Tabs.Content>
    <Tabs.Content value="team">Your team</Tabs.Content>
  </Tabs.Root>
);
