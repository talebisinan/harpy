import { Badge, ToggleGroup } from "@harpy/ui";

/** Filters: apart from each other, with a number. */
export default () => (
  <ToggleGroup.Root value={["all"]} data-variant="chips" aria-label="Show">
    <ToggleGroup.Item value="all">Everything <b>28</b></ToggleGroup.Item>
    <ToggleGroup.Item value="sale"><Badge variant="plain" tone="accent">On sale</Badge> <b>4</b></ToggleGroup.Item>
    <ToggleGroup.Item value="gone"><Badge variant="plain" tone="danger" icon="close">Sold out</Badge> <b>1</b></ToggleGroup.Item>
  </ToggleGroup.Root>
);
