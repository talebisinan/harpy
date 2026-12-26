import { Slider } from "@harpy/ui";

export default () => (
  <Slider.Root value={[30]} min={0} max={100} step={10}>
    <Slider.Label>Volume</Slider.Label>
    <Slider.ValueText />
    <Slider.Control>
      <Slider.Track><Slider.Range /></Slider.Track>
      <Slider.Thumb index={0} />
    </Slider.Control>
  </Slider.Root>
);
