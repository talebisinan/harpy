import type { BehaviorHost, FormRole, ItemProps, Props } from "./behavior.ts";

const FIELD = "harpy-field";
const FIELD_STATES = ["disabled", "invalid", "readOnly", "required"] as const;

const members = new Set<FormMember>();
const memberOf = new WeakMap<Element, FormMember>();
const fields = new WeakMap<Element, BehaviorHost>();
/** The custom elements that can be members. Looking for them is cheaper than asking every element. */
const memberTags: string[] = [];
/** The shadow roots whose forms are followed. Their events do not get out to the window. */
const followed = new WeakSet<Node>();

export function addMemberTag(tag: string): void {
  if (memberTags.push(tag) === 1) followForms(window);
}

/** What a component can do about a form. The rest is here. */
export interface FormHost extends BehaviorHost {
  /** Goes back to the first values and shows them. */
  reset(): void;
  /** Makes what the native fields show the values that a reset gives them. */
  keepWhatIsShown(): void;
}

/** A component whose value belongs to a form: it follows resets, disabled fieldsets and a Field around it. */
export class FormMember {
  readonly host: FormHost;
  readonly #role: FormRole;
  readonly #changed: () => void;
  #fieldsets: MutationObserver | null = null;
  #isInDisabledFieldset = false;
  #field: FieldState | null = null;
  /** The Field it was in last. */
  #around: BehaviorHost | undefined;
  #known = "";

  /** `changed` is called when `settings` or `describe` have a new answer. */
  constructor(host: FormHost, role: FormRole, changed: () => void) {
    this.host = host;
    this.#role = role;
    this.#changed = () => {};
    members.add(this);
    memberOf.set(host.element, this);
    this.moved();
    this.#changed = changed;
  }

  stop(): void {
    members.delete(this);
    this.#fieldsets?.disconnect();
    // The label of the Field may have led to this one.
    this.#around?.refresh();
    // Root stays, and a component that starts again adds a field of its own.
    sentField(this.host, "input", null);
  }

  /** Called when it has a new place in the page. */
  moved(): void {
    const root = this.host.element.getRootNode();
    if (root instanceof ShadowRoot && !followed.has(root)) {
      followed.add(root);
      followForms(root);
    }
    // The labels of the Field it has left and of the one it has joined may lead elsewhere now.
    const around = fieldAround(this.host.element);
    if (around !== this.#around) {
      this.#around?.refresh();
      around?.refresh();
      this.#around = around;
    }
    this.#fieldsets?.disconnect();
    this.#fieldsets = null;
    for (let fieldset = fieldsetAround(this.host.element); fieldset !== null; fieldset = fieldsetAround(fieldset)) {
      this.#fieldsets ??= new MutationObserver(() => this.look());
      this.#fieldsets.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }
    this.look();
  }

  /** Finds out what is said around it. */
  look(): void {
    const field = fieldAround(this.host.element);
    this.#isInDisabledFieldset = isInDisabledFieldset(this.host.element);
    this.#field = field !== undefined && controlsOf(field).includes(this) ? stateOf(field) : null;
    const known = JSON.stringify([this.#isInDisabledFieldset, this.#field]);
    if (known === this.#known) return;
    this.#known = known;
    this.#changed();
  }

  /** Settings from the outside. An option of the component itself wins over the Field, but not over a fieldset, as in HTML. */
  settings(options: ItemProps): Props {
    const settings: Props = {};
    for (const name of FIELD_STATES) if (options[name] === undefined && this.#field?.[name] === true) settings[name] = true;
    if (this.#isInDisabledFieldset) settings["disabled"] = true;
    return settings;
  }

  /** Adds what screen readers say about the control: the name and the texts of the Field, and that it is wrong. */
  describe(name: string, element: HTMLElement, props: Props, isInvalid: boolean, isNamed: () => boolean): Props {
    const isButton = this.#role.buttons?.includes(name) === true;
    if (!isButton && !this.#role.controls.includes(name)) return props;
    const added: Props = isInvalid ? { "aria-invalid": true } : {};
    if (this.#field !== null) {
      const { label, texts } = this.#field;
      if (label !== undefined && this.host.partsNamed("label").length === 0 && !isNamed()) {
        // A button also says what it does or shows.
        added["aria-labelledby"] = isButton ? `${label} ${element.id}` : label;
      }
      const ids = new Set([...String(props["aria-describedby"] ?? "").split(" "), ...texts].filter(Boolean));
      if (ids.size > 0) added["aria-describedby"] = [...ids].join(" ");
    }
    return { ...props, ...added };
  }

  /** What takes the focus when somebody clicks the label. */
  get focusTarget(): HTMLElement | null {
    const part = [...this.#role.controls, ...(this.#role.buttons ?? [])]
      .flatMap(name => this.host.partsNamed(name)).find(element => !element.hidden);
    if (part === undefined || part.matches("input, button, [tabindex]")) return part ?? null;
    return part.querySelector<HTMLElement>("input:checked, [tabindex='0']") ?? part.querySelector<HTMLElement>("input:not([hidden]), [tabindex]");
  }

  belongsTo(form: HTMLFormElement): boolean {
    const inputs = ["hiddenInput", "hiddenSelect", "itemHiddenInput"].flatMap(name => this.host.partsNamed(name));
    const senders = (inputs.length > 0 ? inputs : this.host.partsNamed("input")) as HTMLInputElement[];
    return senders.length > 0 ? senders.some(element => element.form === form) : form.contains(this.host.element);
  }
}

interface FieldState extends Partial<Record<(typeof FIELD_STATES)[number], boolean>> {
  /** The id of the label. */
  readonly label?: string | undefined;
  /** The ids of the description and of the message that is shown. */
  readonly texts: readonly string[];
}

/** Lets the components in a Field find it. */
export function addField(field: BehaviorHost): void {
  fields.set(field.element, field);
}

/** Passes on that something about the Field has changed. */
export function tellMembers(field: BehaviorHost): void {
  for (const member of membersIn(field)) member.look();
}

/** The components that a Field is about. If it has a Control, that is only the one the Control is a part of. */
export function controlsOf(field: BehaviorHost): FormMember[] {
  const controls = field.partsNamed("control");
  const inside = membersIn(field);
  return controls.length === 0 ? inside : inside.filter(({ host }) => controls.some(control => host.element.contains(control)));
}

function membersIn({ element }: BehaviorHost): FormMember[] {
  if (memberTags.length === 0) return [];
  return [...element.querySelectorAll(memberTags.join())]
    .filter(each => each.closest(FIELD) === element)
    .flatMap(each => memberOf.get(each) ?? []);
}

const fieldAround = (element: HTMLElement): BehaviorHost | undefined => {
  const field = element.closest(FIELD);
  return field === null ? undefined : fields.get(field);
};

function stateOf(field: BehaviorHost): FieldState {
  const state = Object.fromEntries(FIELD_STATES.map(name => [name, field.machine.service.prop(name) === true]));
  const shown = state["invalid"] === true ? ["description", "errorMessage"] : ["description"];
  return {
    ...state,
    label: field.partsNamed("label")[0]?.id,
    texts: shown.flatMap(name => field.partsNamed(name)).map(({ id }) => id),
  };
}

const fieldsetAround = (element: Element): HTMLFieldSetElement | null => element.parentElement?.closest("fieldset") ?? null;

function isInDisabledFieldset(element: HTMLElement): boolean {
  for (let fieldset = fieldsetAround(element); fieldset !== null; fieldset = fieldsetAround(fieldset)) {
    if (!fieldset.disabled) continue;
    // What is in its legend stays usable, for instance a checkbox that enables the rest.
    const legend = [...fieldset.children].find(({ localName }) => localName === "legend");
    if (legend?.contains(element) !== true) return true;
  }
  return false;
}

/** One pair of listeners for all components, however many there are. */
function followForms(root: EventTarget): void {
  // On the way in, so that an app that stops the event cannot keep it from us. It may still prevent the reset.
  root.addEventListener("reset", event => {
    const form = event.target as HTMLFormElement;
    let isDone = false;
    const reset = () => {
      if (isDone || event.defaultPrevented) return;
      isDone = true;
      for (const member of [...members]) {
        if (member.belongsTo(form)) member.host.reset();
        // Its value goes to another form, so the fields in this one must not lose what they show.
        else if (form.contains(member.host.element)) member.host.keepWhatIsShown();
      }
    };
    // Just before the browser resets the native fields, so that whatever reads the form right after finds the first values.
    root.addEventListener("reset", reset, { once: true });
    setTimeout(() => {
      root.removeEventListener("reset", reset);
      reset();
    });
  }, { capture: true });

  // Radio buttons need a name to belong together. One that nobody has given them says nothing to a server.
  root.addEventListener("formdata", event => {
    const { formData } = event as FormDataEvent;
    for (const name of new Set(formData.keys())) {
      if (name.startsWith("harpy-") && [...members].some(({ host }) => host.machine.service.prop("id") === name)) formData.delete(name);
    }
  });
}

/** Whether a form must not be sent without a value. A person could do nothing about it if the component can only be read. */
export const needsValue = ({ required, readOnly }: ItemProps): boolean => required === true && readOnly !== true;

/** Out of sight, but where the browser can point at it when something is missing. */
const OUT_OF_SIGHT = {
  position: "absolute", width: "1px", height: "1px", margin: "-1px", padding: "0", border: "0",
  overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap",
};

/** For a field that only the form reads. The browser focuses it to complain about it, and it passes the focus on. */
export const unseen = (props: Props, focus: () => void): Props =>
  ({ ...props, hidden: undefined, tabindex: -1, "aria-hidden": true, style: OUT_OF_SIGHT, onfocusin: focus });

/** Writes the value of a field that nobody can type into. The machines also write it, and not always what is to be sent. */
export function writeUnseen(input: HTMLInputElement, value: unknown): void {
  const text = String(value ?? "");
  if (input.value !== text) input.value = text;
  if (input.defaultValue !== text) input.defaultValue = text;
}

export interface Choice {
  readonly value: string;
  readonly label: string;
}

/** Fills a select that a form reads. Its options are the first ones of a reset, too, because a reset changes the component first. */
export function fillSelect(select: HTMLSelectElement, choices: readonly Choice[], chosen: ReadonlySet<string>): void {
  const isCurrent = select.options.length === choices.length
    && choices.every(({ value }, index) => select.options[index]!.value === value);
  if (!isCurrent) select.replaceChildren(...choices.map(({ value, label }) => new Option(label, value)));
  for (const option of select.options) choose(option, chosen.has(option.value));
}

/** Makes an option chosen or not, now and after a reset. */
export function choose(option: HTMLOptionElement, isChosen: boolean): void {
  if (option.defaultSelected !== isChosen) option.defaultSelected = isChosen;
  if (option.selected !== isChosen) option.selected = isChosen;
}

interface SentField {
  readonly name?: unknown;
  readonly form?: unknown;
  readonly disabled?: unknown;
  readonly required?: boolean;
}

const sentFields = new WeakMap<BehaviorHost, HTMLElement>();

/**
 * A native field for a component whose visible field does not hold what a form is to get. The page adds it at the end
 * of Root, only while it is needed, and `null` removes it. The browser focuses it to complain, and `focus` passes that on.
 */
export function sentField<Tag extends "input" | "select">(
  host: BehaviorHost, tag: Tag, wanted: SentField | null, focus: () => void = () => {},
): HTMLElementTagNameMap[Tag] | null {
  const root = host.partsNamed("root")[0];
  let field = sentFields.get(host);
  if (wanted === null || root === undefined) {
    field?.remove();
    sentFields.delete(host);
    return null;
  }
  if (field === undefined) {
    field = document.createElement(tag);
    sentFields.set(host, field);
    // Named like the included fields of other components, which the style leaves alone.
    Object.assign(field.dataset, { scope: root.dataset["scope"], part: `hidden-${tag}` });
    field.tabIndex = -1;
    field.ariaHidden = "true";
    Object.assign(field.style, OUT_OF_SIGHT);
    field.addEventListener("focus", focus);
  }
  if (field.parentElement !== root) root.append(field);
  for (const name of ["name", "form"] as const) {
    const text = wanted[name];
    if (typeof text !== "string") field.removeAttribute(name);
    else if (field.getAttribute(name) !== text) field.setAttribute(name, text);
  }
  field.toggleAttribute("disabled", wanted.disabled === true);
  field.toggleAttribute("required", wanted.required === true);
  return field as HTMLElementTagNameMap[Tag];
}
