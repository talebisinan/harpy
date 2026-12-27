import "@harpy/ui/page";
import { createState, For, mount, type Component } from "@harpy/harpy";
import { applyUpdates } from "@harpy/reactive";
import {
  Checkbox, ColorPicker, Combobox, DatePicker, Editable, Field, FileUpload, NumberInput, PasswordInput, PinInput, RadioGroup,
  RatingGroup, Select, Slider, Switch, TagsInput, type FileDetails,
} from "@harpy/ui";

/** Props of a Root. Not checked, so that the same file also runs with a version that lacks some of them. */
type Given = Record<string, unknown>;
type Heard = (state: string, value: unknown) => void;
interface Look {
  readonly given: Given;
  /** Whether the control brings a label of its own. In a Field it does not need one. */
  readonly labelled: boolean;
  readonly heard: Heard;
}

const firstBoxes = createState<readonly string[]>(["first"]);
const LETTERS = ["a", "b", "c"];
const letters = createState<readonly string[]>(LETTERS);

const Options = ({ of: { Item, ItemText, Positioner, Content } }: { of: typeof Select | typeof Combobox }) => (
  <Positioner>
    <Content>
      <For each={letters} key={letter => letter}>
        {letter => <Item value={letter()}><ItemText>{() => `Item ${letter()}`}</ItemText></Item>}
      </For>
    </Content>
  </Positioner>
);

/** Every control that a form can send, as short as it can be written. All of them are called "x" in the form. */
const controls: Record<string, Component<Look>> = {
  Select: ({ given, labelled, heard }) => (
    <Select.Root name="x" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <Select.Label>Label</Select.Label>}
      <Select.Control><Select.Trigger><Select.ValueText placeholder="Choose" /></Select.Trigger></Select.Control>
      <Options of={Select} />
    </Select.Root>
  ),
  /** The way to connect a Select with a Field that has always worked, and another one next to it that the Field is not about. */
  SelectAsControl: ({ given }) => (
    <>
      <Select.Root name="x" {...given}>
        <Select.Control><Field.Control as={Select.Trigger}><Select.ValueText placeholder="Choose" /></Field.Control></Select.Control>
        <Options of={Select} />
      </Select.Root>
      <Select.Root name="beside">
        <Select.Control><Select.Trigger aria-label="Beside"><Select.ValueText placeholder="Choose" /></Select.Trigger></Select.Control>
        <Options of={Select} />
      </Select.Root>
    </>
  ),
  /** Two controls in one place, of which the first can be taken away. */
  TwoCheckboxes: () => (
    <>
      <For each={firstBoxes} key={name => name}>{() => <Checkbox.Root name="first"><Checkbox.Control>box</Checkbox.Control></Checkbox.Root>}</For>
      <Checkbox.Root name="second"><Checkbox.Control>box</Checkbox.Control></Checkbox.Root>
    </>
  ),
  Combobox: ({ given, labelled, heard }) => (
    <Combobox.Root name="x" openOnClick {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <Combobox.Label>Label</Combobox.Label>}
      <Combobox.Control><Combobox.Input /></Combobox.Control>
      <Options of={Combobox} />
    </Combobox.Root>
  ),
  Checkbox: ({ given, labelled, heard }) => (
    <Checkbox.Root name="x" {...given} onCheckedChange={({ checked }) => heard("checked", checked)}>
      <Checkbox.Control>box</Checkbox.Control>
      {labelled && <Checkbox.Label>Label</Checkbox.Label>}
    </Checkbox.Root>
  ),
  Switch: ({ given, labelled, heard }) => (
    <Switch.Root name="x" {...given} onCheckedChange={({ checked }) => heard("checked", checked)}>
      <Switch.Control>box</Switch.Control>
      {labelled && <Switch.Label>Label</Switch.Label>}
    </Switch.Root>
  ),
  RadioGroup: ({ given, labelled, heard }) => (
    <RadioGroup.Root name="x" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <RadioGroup.Label>Label</RadioGroup.Label>}
      {LETTERS.map(letter => <RadioGroup.Item value={letter}><RadioGroup.ItemText>{`Item ${letter}`}</RadioGroup.ItemText></RadioGroup.Item>)}
    </RadioGroup.Root>
  ),
  Slider: ({ given, labelled, heard }) => (
    <Slider.Root name="x" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <Slider.Label>Label</Slider.Label>}
      <Slider.Control style="width: 200px">
        <Slider.Track><Slider.Range /></Slider.Track>
        {((given["value"] ?? [0]) as number[]).map((_, index) => <Slider.Thumb index={index}>o</Slider.Thumb>)}
      </Slider.Control>
    </Slider.Root>
  ),
  NumberInput: ({ given, labelled, heard }) => (
    <NumberInput.Root name="x" {...given} onValueChange={({ value, valueAsNumber }) => heard("value", [value, valueAsNumber])}>
      {labelled && <NumberInput.Label>Label</NumberInput.Label>}
      <NumberInput.Control><NumberInput.Input /><NumberInput.IncrementTrigger>+</NumberInput.IncrementTrigger></NumberInput.Control>
    </NumberInput.Root>
  ),
  RatingGroup: ({ given, labelled, heard }) => (
    <RatingGroup.Root name="x" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <RatingGroup.Label>Label</RatingGroup.Label>}
      <RatingGroup.Control>{[1, 2, 3, 4, 5].map(index => <RatingGroup.Item index={index}>★</RatingGroup.Item>)}</RatingGroup.Control>
    </RatingGroup.Root>
  ),
  DatePicker: ({ given, labelled, heard }) => (
    <DatePicker.Root name="x" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <DatePicker.Label>Label</DatePicker.Label>}
      <DatePicker.Control><DatePicker.Input /><DatePicker.Trigger>Calendar</DatePicker.Trigger></DatePicker.Control>
      <DatePicker.Positioner><DatePicker.Content><DatePicker.Table /></DatePicker.Content></DatePicker.Positioner>
    </DatePicker.Root>
  ),
  TagsInput: ({ given, labelled, heard }) => {
    const tags = createState((given["value"] ?? []) as string[]);
    return (
      <TagsInput.Root name="x" {...given} value={tags} onValueChange={({ value }) => (tags.set(value), heard("value", value))}>
        {labelled && <TagsInput.Label>Label</TagsInput.Label>}
        <TagsInput.Control>
          <For each={tags} key={tag => tag}>
            {(tag, index) => (
              <TagsInput.Item index={index} value={tag}>
                <TagsInput.ItemPreview><TagsInput.ItemText>{tag}</TagsInput.ItemText></TagsInput.ItemPreview>
                <TagsInput.ItemInput />
              </TagsInput.Item>
            )}
          </For>
          <TagsInput.Input />
        </TagsInput.Control>
      </TagsInput.Root>
    );
  },
  PinInput: ({ given, labelled, heard }) => (
    <PinInput.Root name="x" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <PinInput.Label>Label</PinInput.Label>}
      <PinInput.Control>{[0, 1, 2].map(index => <PinInput.Input index={index} />)}</PinInput.Control>
    </PinInput.Root>
  ),
  ColorPicker: ({ given, labelled, heard }) => (
    <ColorPicker.Root name="x" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <ColorPicker.Label>Label</ColorPicker.Label>}
      <ColorPicker.Control>
        <ColorPicker.Trigger><ColorPicker.ValueText /></ColorPicker.Trigger>
        <ColorPicker.ChannelInput channel="hex" />
      </ColorPicker.Control>
    </ColorPicker.Root>
  ),
  FileUpload: ({ given, labelled, heard }) => {
    const files = createState<FileDetails[]>([]);
    return (
      <FileUpload.Root
        name="x" {...given}
        onFileChange={({ acceptedFiles }) => (files.set(acceptedFiles), heard("files", acceptedFiles.map(({ name }) => name)))}
      >
        {labelled && <FileUpload.Label>Label</FileUpload.Label>}
        <FileUpload.Trigger>Choose files</FileUpload.Trigger>
        <FileUpload.ItemGroup>
          <For each={files} key={({ id }) => id}>
            {file => <FileUpload.Item id={file().id}><FileUpload.ItemName /></FileUpload.Item>}
          </For>
        </FileUpload.ItemGroup>
      </FileUpload.Root>
    );
  },
  PasswordInput: ({ given, labelled }) => (
    <PasswordInput.Root name="x" {...given}>
      {labelled && <PasswordInput.Label>Label</PasswordInput.Label>}
      <PasswordInput.Control><PasswordInput.Input /></PasswordInput.Control>
    </PasswordInput.Root>
  ),
  Editable: ({ given, labelled, heard }) => (
    <Editable.Root name="x" activationMode="click" {...given} onValueChange={({ value }) => heard("value", value)}>
      {labelled && <Editable.Label>Label</Editable.Label>}
      <Editable.Area><Editable.Input /><Editable.Preview /></Editable.Area>
      <Editable.Control><Editable.EditTrigger>Edit</Editable.EditTrigger><Editable.CancelTrigger>Cancel</Editable.CancelTrigger></Editable.Control>
    </Editable.Root>
  ),
};

interface Around {
  /** Props of a Field.Root around the control, which then has no label of its own. */
  readonly field?: Given;
  /** Whether the outer one of two fieldsets around it is disabled. */
  readonly fieldset?: boolean;
  /** Whether it all is in a shadow root. */
  readonly shadow?: boolean;
}

const heard: [state: string, value: unknown][] = [];
const field = createState<Given>({});
const isFieldsetDisabled = createState(false);

function show(control: string, given: Given = {}, around: Around = {}): void {
  const look = { given, labelled: around.field === undefined, heard: (state: string, value: unknown) => void heard.push([state, value]) };
  const Look = controls[control]!;
  const Control = () => <Look {...look} />;
  field.set(around.field ?? {});
  isFieldsetDisabled.set(around.fieldset ?? false);
  const read = (name: string) => () => field()[name] as boolean | undefined;
  const inField = () => (
    <Field.Root invalid={read("invalid")} disabled={read("disabled")} readOnly={read("readOnly")} required={read("required")}>
      <Field.Label>Field label</Field.Label>
      <Control />
      <Field.Description>Description</Field.Description>
      <Field.ErrorMessage>Mistake</Field.ErrorMessage>
    </Field.Root>
  );
  mount(
    () => (
      <>
        <form id="form" onSubmit={({ formData }) => void heard.push(["submit", formData])}>
          {around.fieldset === undefined
            ? around.field === undefined ? <Control /> : inField()
            : <fieldset disabled={isFieldsetDisabled}><fieldset><Control /></fieldset></fieldset>}
          <button type="submit">Send</button>
          <button type="reset">Start again</button>
        </form>
        <form id="other"><button type="reset">Start the other again</button></form>
      </>
    ),
    containerFor(around),
  );
}

function containerFor({ shadow }: Around): Element {
  const app = document.querySelector("#app")!;
  if (shadow !== true) return app;
  const inside = document.createElement("div");
  app.attachShadow({ mode: "open" }).append(inside);
  return inside;
}

type Entry = readonly [name: string, value: string];

const forms = {
  show,
  removeFirstBox: () => (firstBoxes.set([]), applyUpdates()),
  /** What was heard since the last time. */
  heard: () => heard.splice(0),
  setLetters: (next: readonly string[]) => (letters.set(next), applyUpdates()),
  setField: (next: Given) => (field.set(next), applyUpdates()),
  setFieldsetDisabled: (next: boolean) => (isFieldsetDisabled.set(next), applyUpdates()),
  /** What a form would send. Files are shown by their name. */
  sent: (id = "form"): Entry[] => [...new FormData(document.querySelector<HTMLFormElement>(`#${id}`)!)]
    .map(([name, value]) => [name, typeof value === "string" ? value : `file ${value.name}`]),
};
export type Forms = typeof forms;
Object.assign(globalThis, { forms });
