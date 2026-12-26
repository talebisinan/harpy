import { createState, For, type Child, type State } from "@harpy/harpy";
import {
  AlertDialog, ColorPicker, Combobox, DatePicker, Dialog, Field, Menu, RadioGroup, Select, Slider, Switch, Tabs, Toast,
  ToggleGroup, Tooltip, TreeView,
} from "@harpy/ui";

export type Look = "none" | "soft" | "print";

interface Message {
  readonly id: number;
  readonly text: string;
}

const LOOKS: readonly (readonly [Look, string])[] = [["none", "No styles"], ["soft", "Soft"], ["print", "Print"]];
const CITIES = ["Amsterdam", "Berlin", "Copenhagen", "Istanbul", "Lisbon", "London", "Oslo", "Tokyo"];
const LANGUAGES = [["en", "English"], ["de", "German"], ["tr", "Turkish"], ["ja", "Japanese"]] as const;

/** One small app. Its look comes from a style sheet alone, so this file has no classes. */
export function Settings({ look }: { look: State<Look> }) {
  const messages = createState<readonly Message[]>([]);
  let nextId = 1;
  const notify = (text: string) => messages.update(all => [...all, { id: nextId++, text }]);

  return (
    <>
      <header>
        <h1>Project settings</h1>
        <ToggleGroup.Root
          aria-label="Style sheet" deselectable={false}
          value={() => [look()]} onValueChange={({ value }) => look.set(value[0] as Look)}
        >
          {LOOKS.map(([value, label]) => <ToggleGroup.Item value={value}>{label}</ToggleGroup.Item>)}
        </ToggleGroup.Root>
      </header>

      <Tabs.Root value="general">
        <Tabs.List aria-label="Settings">
          <Tabs.Trigger value="general">General</Tabs.Trigger>
          <Tabs.Trigger value="launch">Launch</Tabs.Trigger>
          <Tabs.Trigger value="alerts">Alerts</Tabs.Trigger>
          <Tabs.Trigger value="team">Team</Tabs.Trigger>
          <Tabs.Indicator />
        </Tabs.List>
        <Tabs.Content value="general"><General notify={notify} /></Tabs.Content>
        <Tabs.Content value="launch"><Launch /></Tabs.Content>
        <Tabs.Content value="alerts"><Alerts /></Tabs.Content>
        <Tabs.Content value="team"><Team notify={notify} /></Tabs.Content>
      </Tabs.Root>

      <Toast.Region>
        <For each={messages} key={message => message.id}>
          {message => (
            <Toast.Root onOpenChange={() => messages.update(all => all.filter(({ id }) => id !== message().id))}>
              <Toast.Title>{() => message().text}</Toast.Title>
              <Toast.CloseTrigger aria-label="Close">✕</Toast.CloseTrigger>
            </Toast.Root>
          )}
        </For>
      </Toast.Region>
    </>
  );
}

type Notify = (text: string) => void;

function General({ notify }: { notify: Notify }) {
  const name = createState("Harpy");
  return (
    <>
      <Field.Root invalid={() => name().trim() === ""} required>
        <Field.Label>Project name</Field.Label>
        <Field.Control value={name} onInput={({ value }) => name.set(value ?? "")} />
        <Field.Description>Everybody on the team sees it.</Field.Description>
        <Field.ErrorMessage>A project needs a name.</Field.ErrorMessage>
      </Field.Root>

      <Select.Root value={["en"]}>
        <Select.Label>Language</Select.Label>
        <Select.Control>
          <Select.Trigger><Select.ValueText /><Select.Indicator>▾</Select.Indicator></Select.Trigger>
        </Select.Control>
        <Select.Positioner>
          <Select.Content>
            {LANGUAGES.map(([value, label]) => (
              <Select.Item value={value}>
                <Select.ItemText>{label}</Select.ItemText><Select.ItemIndicator>✓</Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Positioner>
      </Select.Root>

      <Combobox.Root value={["Istanbul"]} openOnClick>
        <Combobox.Label>Time zone</Combobox.Label>
        <Combobox.Control>
          <Combobox.Input placeholder="Search a city" />
          <Combobox.Trigger aria-label="Show cities">▾</Combobox.Trigger>
        </Combobox.Control>
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Empty>No such city</Combobox.Empty>
            {CITIES.map(city => (
              <Combobox.Item value={city}>
                <Combobox.ItemText>{city}</Combobox.ItemText><Combobox.ItemIndicator>✓</Combobox.ItemIndicator>
              </Combobox.Item>
            ))}
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox.Root>

      <footer>
        <button type="button" onClick={() => notify("Settings saved")}>Save</button>
        <DeleteProject onDelete={() => notify("Not really deleted, this is a demo")} />
      </footer>
    </>
  );
}

const DangerButton = ({ children, ...props }: { children?: Child }) => (
  <button {...props} data-tone="danger">{children}</button>
);

/** The dialog trigger is also a component of the app. */
const DeleteProject = ({ onDelete }: { onDelete: () => void }) => (
  <AlertDialog.Root>
    <AlertDialog.Trigger as={DangerButton}>Delete project</AlertDialog.Trigger>
    <AlertDialog.Backdrop />
    <AlertDialog.Positioner>
      <AlertDialog.Content>
        <AlertDialog.Title>Delete this project?</AlertDialog.Title>
        <AlertDialog.Description>Everybody on the team loses it. You cannot undo this.</AlertDialog.Description>
        <footer>
          <AlertDialog.CloseTrigger>Keep it</AlertDialog.CloseTrigger>
          <AlertDialog.CloseTrigger as={DangerButton} onClick={onDelete}>Delete</AlertDialog.CloseTrigger>
        </footer>
      </AlertDialog.Content>
    </AlertDialog.Positioner>
  </AlertDialog.Root>
);

/** The one calendar shows days, months and years. A click on the month goes one step out. */
const LaunchDates = () => (
  <DatePicker.Root selectionMode="range" value={["2027-03-08", "2027-03-12"]} startOfWeek={1}>
    <DatePicker.Label>Launch week</DatePicker.Label>
    <DatePicker.Control>
      <DatePicker.Input index={0} aria-label="First day" /><DatePicker.Input index={1} aria-label="Last day" />
      <DatePicker.Trigger aria-label="Open the calendar">▾</DatePicker.Trigger>
    </DatePicker.Control>
    <DatePicker.Positioner>
      <DatePicker.Content>
        <DatePicker.ViewControl>
          <DatePicker.PrevTrigger>‹</DatePicker.PrevTrigger>
          <DatePicker.ViewTrigger><DatePicker.RangeText /></DatePicker.ViewTrigger>
          <DatePicker.NextTrigger>›</DatePicker.NextTrigger>
        </DatePicker.ViewControl>
        <DatePicker.Table />
      </DatePicker.Content>
    </DatePicker.Positioner>
  </DatePicker.Root>
);

const PosterColor = () => (
  <ColorPicker.Root value="#e4572e">
    <ColorPicker.Label>Poster color</ColorPicker.Label>
    <ColorPicker.Control>
      <ColorPicker.ChannelInput channel="hex" />
      <ColorPicker.Trigger aria-label="Choose a color"><ColorPicker.Swatch /></ColorPicker.Trigger>
    </ColorPicker.Control>
    <ColorPicker.Positioner>
      <ColorPicker.Content>
        <ColorPicker.Area><ColorPicker.AreaBackground /><ColorPicker.AreaThumb /></ColorPicker.Area>
        <ColorPicker.ChannelSlider channel="hue">
          <ColorPicker.ChannelSliderTrack><ColorPicker.ChannelSliderThumb /></ColorPicker.ChannelSliderTrack>
        </ColorPicker.ChannelSlider>
        <ColorPicker.SwatchGroup>
          {["#e4572e", "#f3a712", "#2e86ab", "#3b8f5a"].map(value => (
            <ColorPicker.SwatchTrigger value={value}><ColorPicker.Swatch /></ColorPicker.SwatchTrigger>
          ))}
        </ColorPicker.SwatchGroup>
      </ColorPicker.Content>
    </ColorPicker.Positioner>
  </ColorPicker.Root>
);

const FOLDERS = [
  { name: "Website", files: ["Home page", "Prices"] },
  { name: "Press", files: ["Photos", "Interview"] },
] as const;

const LaunchFiles = () => (
  <TreeView.Root expandedValue={["Website"]} checkedValue={["Home page"]}>
    <TreeView.Label>Goes public</TreeView.Label>
    <TreeView.Tree>
      {FOLDERS.map(({ name, files }) => (
        <TreeView.Branch value={name}>
          <TreeView.BranchControl>
            <TreeView.BranchIndicator>▸</TreeView.BranchIndicator>
            <TreeView.NodeCheckbox /><TreeView.BranchText>{name}</TreeView.BranchText>
          </TreeView.BranchControl>
          <TreeView.BranchContent>
            {files.map(file => (
              <TreeView.Item value={file}><TreeView.NodeCheckbox /><TreeView.ItemText>{file}</TreeView.ItemText></TreeView.Item>
            ))}
          </TreeView.BranchContent>
        </TreeView.Branch>
      ))}
    </TreeView.Tree>
  </TreeView.Root>
);

const Launch = () => <><LaunchDates /><PosterColor /><LaunchFiles /></>;

const Alerts = () => (
  <>
    <Switch.Root checked>
      <Switch.Label>Email me when a build fails</Switch.Label>
      <Switch.Control><Switch.Thumb /></Switch.Control>
    </Switch.Root>
    <Switch.Root>
      <Switch.Label>Send a weekly summary</Switch.Label>
      <Switch.Control><Switch.Thumb /></Switch.Control>
    </Switch.Root>
    <RadioGroup.Root value="mentions">
      <RadioGroup.Label>Notify me about</RadioGroup.Label>
      {[["all", "Everything"], ["mentions", "Mentions"], ["none", "Nothing"]].map(([value, label]) => (
        <RadioGroup.Item value={value!}><RadioGroup.ItemControl /><RadioGroup.ItemText>{label}</RadioGroup.ItemText></RadioGroup.Item>
      ))}
    </RadioGroup.Root>
    <Slider.Root value={[60]} step={5}>
      <Slider.Label>Volume</Slider.Label>
      <Slider.ValueText />
      <Slider.Control><Slider.Track><Slider.Range /></Slider.Track><Slider.Thumb index={0} /></Slider.Control>
    </Slider.Root>
  </>
);

const Team = ({ notify }: { notify: Notify }) => (
  <>
    <ul>{["Ada", "Grace", "Linus"].map(person => <Member person={person} notify={notify} />)}</ul>
    <Dialog.Root>
      <Tooltip.Root openDelay={200}>
        <Tooltip.Trigger as={Dialog.Trigger}>Invite</Tooltip.Trigger>
        <Tooltip.Positioner><Tooltip.Content>Adds somebody to the team</Tooltip.Content></Tooltip.Positioner>
      </Tooltip.Root>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content>
          <Dialog.Title>Invite somebody</Dialog.Title>
          <Field.Root>
            <Field.Label>Email</Field.Label>
            <Field.Control type="email" placeholder="name@example.com" />
          </Field.Root>
          <footer>
            <Dialog.CloseTrigger onClick={() => notify("Invitation sent, or it would be")}>Send</Dialog.CloseTrigger>
          </footer>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  </>
);

const Member = ({ person, notify }: { person: string; notify: Notify }) => (
  <li>
    <span>{person}</span>
    <Menu.Root onSelect={({ value }) => notify(`${value} ${person}`)}>
      <Menu.Trigger aria-label={`Actions for ${person}`}>⋯</Menu.Trigger>
      <Menu.Positioner>
        <Menu.Content>
          <Menu.Item value="Promoted">Make admin</Menu.Item>
          <Menu.Root onSelect={({ value }) => notify(`${person} moved to ${value}`)}>
            <Menu.TriggerItem><span>Move to</span><span>▸</span></Menu.TriggerItem>
            <Menu.Positioner>
              <Menu.Content>
                <Menu.Item value="Design">Design</Menu.Item>
                <Menu.Item value="Engineering">Engineering</Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Menu.Root>
          <Menu.Separator />
          <Menu.Item value="Removed">Remove</Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
    </Menu.Root>
  </li>
);
