import { ScrollArea } from "@harpy/ui";

const PORTS = ["Bergen", "Cork", "Gdansk", "Hamburg", "Kiel", "Lisbon", "Malmö", "Oslo", "Porto", "Riga", "Tallinn", "Turku"];

export default () => (
  <ScrollArea.Root>
    <ScrollArea.Viewport style={{ height: "6rem" }}>
      <ScrollArea.Content>
        {PORTS.map(port => <div>{port}</div>)}
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar orientation="vertical"><ScrollArea.Thumb /></ScrollArea.Scrollbar>
  </ScrollArea.Root>
);
