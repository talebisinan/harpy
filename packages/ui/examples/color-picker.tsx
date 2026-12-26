import { createState } from "@harpy/harpy";
import { ColorPicker } from "@harpy/ui";

export default () => {
  const color = createState("#2255cc");
  return (
    <>
      <ColorPicker.Root value={color} onValueChange={({ value }) => color.set(value)} name="accent">
        <ColorPicker.Label>Accent</ColorPicker.Label>
        <ColorPicker.Control>
          <ColorPicker.Trigger><ColorPicker.Swatch /> Choose a color</ColorPicker.Trigger>
          <ColorPicker.ChannelInput channel="hex" />
        </ColorPicker.Control>
        <ColorPicker.Positioner>
          <ColorPicker.Content>
            <ColorPicker.Area><ColorPicker.AreaBackground /><ColorPicker.AreaThumb /></ColorPicker.Area>
            <ColorPicker.ChannelSlider channel="hue">
              <ColorPicker.ChannelSliderTrack><ColorPicker.ChannelSliderThumb /></ColorPicker.ChannelSliderTrack>
            </ColorPicker.ChannelSlider>
            <ColorPicker.ChannelSlider channel="alpha">
              <ColorPicker.TransparencyGrid />
              <ColorPicker.ChannelSliderTrack><ColorPicker.ChannelSliderThumb /></ColorPicker.ChannelSliderTrack>
            </ColorPicker.ChannelSlider>
            <ColorPicker.SwatchGroup>
              {["#c0392b", "#27ae60"].map(value => (
                <ColorPicker.SwatchTrigger value={value}>
                  <ColorPicker.Swatch /> <ColorPicker.SwatchIndicator />
                </ColorPicker.SwatchTrigger>
              ))}
            </ColorPicker.SwatchGroup>
          </ColorPicker.Content>
        </ColorPicker.Positioner>
      </ColorPicker.Root>
      <output>{color}</output>
    </>
  );
};
