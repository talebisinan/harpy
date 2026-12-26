import { createState } from "@harpy/harpy";
import { Menu } from "@harpy/ui";

export default () => {
  const last = createState("Nothing yet");
  return (
    <Menu.Root onSelect={({ value }) => last.set(value)}>
      <Menu.ContextTrigger>Right-click here</Menu.ContextTrigger>
      <Menu.Positioner>
        <Menu.Content>
          <Menu.Item value="rename">Rename</Menu.Item>
          <Menu.Item value="delete">Delete</Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
      <output>{last}</output>
    </Menu.Root>
  );
};
