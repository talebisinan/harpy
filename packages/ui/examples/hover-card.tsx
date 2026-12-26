import { HoverCard } from "@harpy/ui";

export default () => (
  <HoverCard.Root openDelay={100}>
    <HoverCard.Trigger href="#ada">@ada</HoverCard.Trigger>
    <HoverCard.Positioner>
      <HoverCard.Content>Ada Lovelace wrote the first program.</HoverCard.Content>
    </HoverCard.Positioner>
  </HoverCard.Root>
);
