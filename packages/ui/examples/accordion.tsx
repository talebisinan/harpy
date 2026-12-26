import { Accordion } from "@harpy/ui";

export default () => (
  <Accordion.Root value={["shipping"]} collapsible>
    <Accordion.Item value="shipping">
      <h3><Accordion.ItemTrigger>Shipping <Accordion.ItemIndicator /></Accordion.ItemTrigger></h3>
      <Accordion.ItemContent>We ship within two days.</Accordion.ItemContent>
    </Accordion.Item>
    <Accordion.Item value="returns">
      <h3><Accordion.ItemTrigger>Returns <Accordion.ItemIndicator /></Accordion.ItemTrigger></h3>
      <Accordion.ItemContent>You have 30 days.</Accordion.ItemContent>
    </Accordion.Item>
  </Accordion.Root>
);
