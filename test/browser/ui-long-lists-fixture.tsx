import "@harpy/ui/page";
import { createState, For, mount, type Component } from "@harpy/harpy";
import { applyUpdates } from "@harpy/reactive";
import { Combobox, Listbox, Menu, Select, TreeView } from "@harpy/ui";

interface Option {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

const options = createState<readonly Option[]>([]);
const heard: (readonly string[])[] = [];
const hear = ({ value }: { value: readonly string[] }) => void heard.push(value);

/** Never more than ten groups, so that counting the work shows what each option costs. */
const groupSize = () => Math.max(10, Math.ceil(options().length / 10));
const groups = () => Array.from({ length: Math.ceil(options().length / groupSize()) }, (_, index) => index);

const Items = ({ of: { Item, ItemText, ItemIndicator } }: { of: typeof Listbox | typeof Select | typeof Combobox }) => (
  <For each={options} key={({ value }) => value}>
    {option => (
      <Item value={option().value} disabled={() => option().disabled === true}>
        <ItemText>{() => option().label}</ItemText>
        <ItemIndicator>*</ItemIndicator>
      </Item>
    )}
  </For>
);

const SelectList = ({ multiple = false }: { multiple?: boolean }) => (
  <Select.Root name="x" multiple={multiple} onValueChange={hear}>
    <Select.Label>Options</Select.Label>
    <Select.Control><Select.Trigger><Select.ValueText placeholder="Choose" /></Select.Trigger></Select.Control>
    <Select.Positioner><Select.Content style="height: 200px; overflow: auto"><Items of={Select} /></Select.Content></Select.Positioner>
  </Select.Root>
);

const lists: Record<string, Component> = {
  listbox: () => (
    <Listbox.Root onValueChange={hear}>
      <Listbox.Label>Options</Listbox.Label>
      <Listbox.Content style="height: 200px; overflow: auto"><Items of={Listbox} /></Listbox.Content>
    </Listbox.Root>
  ),
  select: () => <SelectList />,
  selectMultiple: () => <SelectList multiple />,
  combobox: () => (
    <Combobox.Root openOnClick onValueChange={hear}>
      <Combobox.Label>Options</Combobox.Label>
      <Combobox.Control><Combobox.Input /></Combobox.Control>
      <Combobox.Positioner><Combobox.Content style="height: 200px; overflow: auto"><Items of={Combobox} /></Combobox.Content></Combobox.Positioner>
    </Combobox.Root>
  ),
  groupedCombobox: () => (
    <Combobox.Root openOnClick onValueChange={hear}>
      <Combobox.Label>Options</Combobox.Label>
      <Combobox.Control><Combobox.Input /></Combobox.Control>
      <Combobox.Positioner>
        <Combobox.Content style="height: 200px; overflow: auto">
          <For each={groups} key={group => group}>
            {group => (
              <Combobox.ItemGroup>
                <Combobox.ItemGroupLabel>{() => `Group ${group()}`}</Combobox.ItemGroupLabel>
                <For each={() => options().slice(group() * groupSize(), (group() + 1) * groupSize())} key={({ value }) => value}>
                  {option => (
                    <Combobox.Item value={option().value} disabled={() => option().disabled === true}>
                      <Combobox.ItemText>{() => option().label}</Combobox.ItemText>
                    </Combobox.Item>
                  )}
                </For>
              </Combobox.ItemGroup>
            )}
          </For>
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox.Root>
  ),
  menu: () => (
    <Menu.Root onSelect={({ value }) => void heard.push([value])}>
      <Menu.Trigger>Menu</Menu.Trigger>
      <Menu.Positioner>
        <Menu.Content>
          <For each={options} key={({ value }) => value}>
            {option => <Menu.Item value={option().value}><Menu.ItemText>{() => option().label}</Menu.ItemText></Menu.Item>}
          </For>
          <Menu.Root onSelect={({ value }) => void heard.push([value])}>
            <Menu.TriggerItem>More</Menu.TriggerItem>
            <Menu.Positioner>
              <Menu.Content>
                <For each={options} key={({ value }) => value}>
                  {option => <Menu.Item value={`sub-${option().value}`}><Menu.ItemText>{() => option().label}</Menu.ItemText></Menu.Item>}
                </For>
              </Menu.Content>
            </Menu.Positioner>
          </Menu.Root>
        </Menu.Content>
      </Menu.Positioner>
    </Menu.Root>
  ),
  tree: () => (
    <TreeView.Root expandedValue={["folder"]} onSelectionChange={({ selectedValue }) => void heard.push(selectedValue)}>
      <TreeView.Label>Files</TreeView.Label>
      <TreeView.Tree>
        <TreeView.Branch value="folder">
          <TreeView.BranchControl><TreeView.BranchText>Folder</TreeView.BranchText></TreeView.BranchControl>
          <TreeView.BranchContent>
            <For each={options} key={({ value }) => value}>
              {option => <TreeView.Item value={option().value}><TreeView.ItemText>{() => option().label}</TreeView.ItemText></TreeView.Item>}
            </For>
          </TreeView.BranchContent>
        </TreeView.Branch>
      </TreeView.Tree>
    </TreeView.Root>
  ),
};

const set = (next: readonly Option[]) => (options.set(next), applyUpdates());

const longLists = {
  show: (kind: string, count: number) => {
    options.set(Array.from({ length: count }, (_, index) => ({ value: `o${index}`, label: `Option ${index}` })));
    const List = lists[kind]!;
    mount(() => <List />, document.querySelector("#app")!);
  },
  /** What was chosen since the last time. */
  heard: () => heard.splice(0),
  rename: (value: string, label: string) => set(options().map(each => (each.value === value ? { ...each, label } : each))),
  disable: (value: string) => set(options().map(each => (each.value === value ? { ...each, disabled: true } : each))),
  add: (index: number, value: string, label: string) => set(options().toSpliced(index, 0, { value, label })),
  remove: (value: string) => set(options().filter(each => each.value !== value)),
};
export type LongLists = typeof longLists;
Object.assign(globalThis, { longLists });
