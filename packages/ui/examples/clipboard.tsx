import { Clipboard } from "@harpy/ui";

export default () => (
  <Clipboard.Root value="https://example.com/invite">
    <Clipboard.Label>Invitation link</Clipboard.Label>
    <Clipboard.Control>
      <Clipboard.Input />
      <Clipboard.Trigger>
        <Clipboard.Indicator copied={false}>Copy</Clipboard.Indicator>
        <Clipboard.Indicator copied>Copied</Clipboard.Indicator>
      </Clipboard.Trigger>
    </Clipboard.Control>
  </Clipboard.Root>
);
