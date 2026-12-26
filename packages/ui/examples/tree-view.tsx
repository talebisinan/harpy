import { createState, Show } from "@harpy/harpy";
import { TreeView } from "@harpy/ui";

interface Entry { path: string; name: string; children?: Entry[] }

const FILES: Entry[] = [
  { path: "src", name: "src", children: [
    { path: "src/pages", name: "pages", children: [{ path: "src/pages/home.tsx", name: "home.tsx" }] },
    { path: "src/main.ts", name: "main.ts" },
  ] },
  { path: "package.json", name: "package.json" },
];

/** A folder contains more of itself. */
const Node = ({ entry }: { entry: Entry }) => (
  <Show
    when={() => entry.children !== undefined}
    fallback={<TreeView.Item value={entry.path}><TreeView.ItemText>{entry.name}</TreeView.ItemText></TreeView.Item>}
  >
    <TreeView.Branch value={entry.path}>
      <TreeView.BranchControl>
        <TreeView.BranchIndicator /> <TreeView.BranchText>{entry.name}</TreeView.BranchText>
      </TreeView.BranchControl>
      <TreeView.BranchContent>
        <TreeView.BranchIndentGuide />
        {entry.children?.map(child => <Node entry={child} />)}
      </TreeView.BranchContent>
    </TreeView.Branch>
  </Show>
);

export default () => {
  const selected = createState<string[]>([]);
  return (
    <>
      <TreeView.Root expandedValue={["src"]} selectedValue={selected} onSelectionChange={({ selectedValue }) => selected.set(selectedValue)}>
        <TreeView.Label>Files</TreeView.Label>
        <TreeView.Tree>{FILES.map(entry => <Node entry={entry} />)}</TreeView.Tree>
      </TreeView.Root>
      <output>{() => selected().join(", ")}</output>
    </>
  );
};
