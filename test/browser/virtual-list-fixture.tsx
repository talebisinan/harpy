import { createState, mount, VirtualList } from "@harpy/harpy";

const items = createState<readonly string[]>([]);

const Rows = () => (
  <VirtualList each={items}>
    {item => (
      <div class="row">
        <span class="name">{item}</span>
        <input />
        <button onClick={() => void (document.title = item())}>Pick</button>
      </div>
    )}
  </VirtualList>
);

const Table = () => (
  <table>
    <thead><tr><th>Name</th></tr></thead>
    <VirtualList each={items}>
      {(item, index) => <tr class="row" aria-rowindex={() => index() + 2}><td class="name">{item}</td></tr>}
    </VirtualList>
    <tfoot><tr><td>The end</td></tr></tfoot>
  </table>
);

let unmount = () => {};
const mountAs = (kind: "rows" | "table") => {
  unmount = mount(() => (kind === "rows" ? <Rows /> : <Table />), document.querySelector("#app")!);
};
const show = (count: number, version: number) =>
  items.set(Array.from({ length: count }, (_, i) => `v${version} item ${i}`));

Object.assign(globalThis, { list: { mountAs, show, unmount: () => unmount() } });
