import { createState, effect, type State } from "@harpy/harpy";
import { Button, Card, ColorPicker, Grid, Row, Select, Slider, Stack, Text, ToggleGroup } from "@harpy/ui";
import { variables } from "harpy:examples";

type Scheme = "light dark" | "light" | "dark";
const FONTS: Readonly<Record<string, string>> = {
  "The default": "",
  "The system's": "system-ui, sans-serif",
  "Serif": "Georgia, \"Times New Roman\", serif",
  "Typewriter": "ui-monospace, Menlo, Consolas, monospace",
};
const DEFAULT_RADIUS = 8;

/** What the controls change. It is a stylesheet, because that is what a theme is. */
class Theme {
  readonly scheme = createState<Scheme>("light dark");
  readonly accent = createState("");
  readonly radius = createState(DEFAULT_RADIUS);
  readonly font = createState("The default");

  css(): string {
    const lines = [
      ...(this.scheme() === "light dark" ? [] : [`color-scheme: ${this.scheme()};`]),
      ...(this.accent() === "" ? [] : [`--ui-accent: ${this.accent()};`, `--ui-on-accent: ${textOn(this.accent())};`]),
      ...(this.radius() === DEFAULT_RADIUS ? [] : [`--ui-radius: ${this.radius()}px;`]),
      ...(this.font() === "The default" ? [] : [`--ui-font: ${FONTS[this.font()]};`]),
    ];
    return `:root {\n${lines.map(line => `  ${line}\n`).join("")}}`;
  }

  reset(): void {
    this.scheme.set("light dark");
    this.accent.set("");
    this.radius.set(DEFAULT_RADIUS);
    this.font.set("The default");
  }
}

/** Black or white, whichever is easier to read on `color`. */
function textOn(color: string): string {
  const [red, green, blue] = [1, 3, 5].map(start => (parseInt(color.slice(start, start + 2), 16) / 255) ** 2.2) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.18 ? "#000000" : "#ffffff";
}

export const theme = new Theme();

export function applyTheme(): void {
  const style = document.head.appendChild(document.createElement("style"));
  effect(() => {
    // A site that embeds the page may write its own choice onto the root element, which only `!important` wins over.
    style.textContent = theme.css().replace(/(color-scheme: \w+);/, "$1 !important;");
  });
}

export const SchemeSwitch = () => (
  <ToggleGroup.Root
    aria-label="Light or dark" value={() => [theme.scheme()]} deselectable={false}
    onValueChange={({ value }) => theme.scheme.set(value[0] as Scheme)}
  >
    <ToggleGroup.Item value="light dark">System</ToggleGroup.Item>
    <ToggleGroup.Item value="light">Light</ToggleGroup.Item>
    <ToggleGroup.Item value="dark">Dark</ToggleGroup.Item>
  </ToggleGroup.Root>
);

const AccentPicker = ({ accent }: { accent: State<string> }) => (
  <ColorPicker.Root value={() => accent() || "#2b62a6"} onValueChange={({ value }) => accent.set(value)}>
    <ColorPicker.Label>Accent</ColorPicker.Label>
    <ColorPicker.Control>
      <ColorPicker.Trigger><ColorPicker.Swatch /> Choose</ColorPicker.Trigger>
      <ColorPicker.ChannelInput channel="hex" aria-label="Accent as a number" />
    </ColorPicker.Control>
    <ColorPicker.Positioner>
      <ColorPicker.Content>
        <ColorPicker.Area><ColorPicker.AreaBackground /><ColorPicker.AreaThumb /></ColorPicker.Area>
        <ColorPicker.ChannelSlider channel="hue">
          <ColorPicker.ChannelSliderTrack><ColorPicker.ChannelSliderThumb /></ColorPicker.ChannelSliderTrack>
        </ColorPicker.ChannelSlider>
        <ColorPicker.SwatchGroup>
          {["#2b62a6", "#0f766e", "#7c3aed", "#be185d", "#b45309"].map(value => (
            <ColorPicker.SwatchTrigger value={value}><ColorPicker.Swatch /></ColorPicker.SwatchTrigger>
          ))}
        </ColorPicker.SwatchGroup>
      </ColorPicker.Content>
    </ColorPicker.Positioner>
  </ColorPicker.Root>
);

const isColor = (value: string) => value.startsWith("light-dark(#") || value.startsWith("light-dark(color-mix");

export const ThemeEditor = () => (
  <Stack gap="large">
    <Card variant="panel">
      <Grid gap="large">
        <AccentPicker accent={theme.accent} />
        <Slider.Root value={() => [theme.radius()]} min={0} max={16} onValueChange={({ value }) => theme.radius.set(value[0]!)}>
          <Slider.Label>Radius</Slider.Label><Slider.ValueText />
          <Slider.Control><Slider.Track><Slider.Range /></Slider.Track><Slider.Thumb index={0} /></Slider.Control>
        </Slider.Root>
        <Select.Root value={() => [theme.font()]} onValueChange={({ value }) => theme.font.set(value[0]!)}>
          <Select.Label>Letters</Select.Label>
          <Select.Control><Select.Trigger><Select.ValueText /><Select.Indicator /></Select.Trigger></Select.Control>
          <Select.Positioner>
            <Select.Content>
              {Object.keys(FONTS).map(name => (
                <Select.Item value={name}><Select.ItemText>{name}</Select.ItemText><Select.ItemIndicator /></Select.Item>
              ))}
            </Select.Content>
          </Select.Positioner>
        </Select.Root>
      </Grid>
      <Stack gap="small">
        <Row justify="between">
          <Text tone="muted">This is all your theme needs. Put it in your own stylesheet.</Text>
          <Button variant="link" onClick={() => theme.reset()}>Back to the default</Button>
        </Row>
        <pre class="theme-code" tabindex={0} aria-label="Your theme"><code>{() => theme.css()}</code></pre>
      </Stack>
    </Card>
    <Stack gap="small">
      <h3>Colors</h3>
      <Grid columns="narrow">
        {variables.filter(({ value }) => isColor(value)).map(({ name }) => (
          <Stack gap="tiny" align="start"><span class="color" style={`background: var(${name})`} /><code>{name}</code></Stack>
        ))}
      </Grid>
    </Stack>
    <details>
      <summary>All variables with their values, as a stylesheet</summary>
      <pre tabindex={0}><code>{`:root {\n${variables.map(({ name, value }) => `  ${name}: ${value};`).join("\n")}\n}`}</code></pre>
    </details>
  </Stack>
);
