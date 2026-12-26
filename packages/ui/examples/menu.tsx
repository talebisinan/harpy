import { createState } from "@harpy/harpy";
import { Menu } from "@harpy/ui";

export default () => {
  const last = createState("Nothing yet");
  const wrap = createState(false);
  return (
    <>
      <Menu.Root onSelect={({ value }) => last.set(value)}>
        <Menu.Trigger>Edit <Menu.Indicator /></Menu.Trigger>
        <Menu.Positioner>
          <Menu.Content>
            <Menu.Item value="copy">Copy</Menu.Item>
            <Menu.Item value="paste" disabled>Paste</Menu.Item>
            <Menu.CheckboxItem value="wrap" checked={wrap} onCheckedChange={({ checked }) => wrap.set(checked)}>
              <Menu.ItemIndicator /> <Menu.ItemText>Wrap lines</Menu.ItemText>
            </Menu.CheckboxItem>
            <Menu.Separator />
            <Menu.Root>
              <Menu.TriggerItem>Share</Menu.TriggerItem>
              <Menu.Positioner>
                <Menu.Content>
                  <Menu.Item value="mail" onSelect={() => last.set("Mailed")}>Mail</Menu.Item>
                  <Menu.Item value="link">Link</Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Menu.Root>
          </Menu.Content>
        </Menu.Positioner>
      </Menu.Root>
      <output>{last}</output>
    </>
  );
};
