import { Splitter } from "@harpy/ui";

export default () => (
  <Splitter.Root panels={[{ id: "list", minSize: 20 }, { id: "details", minSize: 20 }]} size={[40, 60]}>
    <Splitter.Panel id="list">List</Splitter.Panel>
    <Splitter.ResizeTrigger id="list:details" aria-label="Resize the list" />
    <Splitter.Panel id="details">Details</Splitter.Panel>
  </Splitter.Root>
);
