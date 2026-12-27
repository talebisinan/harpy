import { whenExitEnds } from "./animations.ts";
import type { Props } from "./behavior.ts";

type Listener = (event: Event) => void;

/** What one component has put on an element. An element can be a part of several. */
interface Applied {
  props: Props;
  readonly listeners: Map<string, Listener>;
}

const PROPERTIES = new Set(["value", "checked", "selected"]);
/** What the machines call a button in English must not hide a name that the feature has given it. */
function hasOwnName(element: HTMLElement): boolean {
  return element.hasAttribute("aria-label") || element.hasAttribute("aria-labelledby") || /\p{L}/u.test(element.textContent ?? "");
}
/** These come from the feature and never change. */
const IDENTITY = new Set(["data-scope", "data-part"]);

export class PartProps {
  readonly #applied = new Map<HTMLElement, Applied>();
  readonly #settled: () => void;

  /** `settled` is called when a part that was closing has disappeared. */
  constructor(settled: () => void = () => {}) {
    this.#settled = settled;
  }

  /** Writes what changed since the last time. `isPrimary` says whether the element is styled as this part. `keepsOwnName` prefers its text to an `aria-label`. */
  apply(element: HTMLElement, next: Props, isPrimary: boolean, keepsOwnName = true): void {
    const applied: Applied = this.#applied.get(element) ?? { props: {}, listeners: new Map() };
    this.#applied.set(element, applied);
    const previous = applied.props;
    applied.props = next;

    for (const name of new Set([...Object.keys(previous), ...Object.keys(next)])) {
      const value = next[name];
      if (name.startsWith("on")) this.#listen(element, applied, name.slice(2));
      else if (IDENTITY.has(name) || name === "hidden" || Object.is(value, previous[name])) continue;
      else if (name === "aria-label" && keepsOwnName && previous[name] === undefined && hasOwnName(element)) applied.props = { ...applied.props, [name]: undefined };
      // Another component decides about the look and state of this element. Only accessibility adds up.
      else if (isPrimary || name.startsWith("aria-")) write(element, name, value, previous[name]);
    }
    // Last, so that the closed state is there and its animation can start.
    if (isPrimary) this.#setHidden(element, next["hidden"] === true, previous["hidden"] as boolean | undefined);
  }

  /** Whether an attribute of the element comes from the feature or from another component. */
  isFromElsewhere(element: HTMLElement, name: string): boolean {
    return element.hasAttribute(name) && this.#applied.get(element)?.props[name] === undefined;
  }

  /** The next `apply` writes what fields contain even if it is the same as before, because a person or the browser may have changed it. */
  distrustFields(): void {
    for (const applied of this.#applied.values()) {
      const { value: _, checked: __, ...others } = applied.props;
      applied.props = others;
    }
  }

  /** Lets a reset by the browser end with what the fields show now. */
  keepFields(): void {
    for (const [element, { props }] of this.#applied) {
      if (element instanceof HTMLSelectElement) for (const option of element.options) option.defaultSelected = option.selected;
      if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) continue;
      if ("checked" in props) (element as HTMLInputElement).defaultChecked = (element as HTMLInputElement).checked;
      // The value of a checkbox is what it sends, not what it shows.
      else if ("value" in props) element.defaultValue = element.value;
    }
  }

  /** Forgets elements that are no longer parts. */
  keepOnly(elements: ReadonlySet<HTMLElement>): void {
    for (const element of this.#applied.keys()) if (!elements.has(element)) this.#release(element);
  }

  releaseAll(): void {
    for (const element of this.#applied.keys()) this.#release(element);
  }

  #listen(element: HTMLElement, applied: Applied, type: string): void {
    if (applied.listeners.has(type)) return;
    const listener: Listener = event => (applied.props[`on${type}`] as Listener | undefined)?.(event);
    applied.listeners.set(type, listener);
    element.addEventListener(type, listener);
  }

  #release(element: HTMLElement): void {
    for (const [type, listener] of this.#applied.get(element)?.listeners ?? []) element.removeEventListener(type, listener);
    this.#applied.delete(element);
  }

  #setHidden(element: HTMLElement, hidden: boolean, previous: boolean | undefined): void {
    if (hidden === (previous ?? null)) return;
    if (!hidden) {
      if (previous === true) element.hidden = false;
      return;
    }
    if (previous === undefined || element.dataset["state"] !== "closed") {
      element.hidden = true;
      return;
    }
    whenExitEnds(element, () => {
      if (this.#applied.get(element)?.props["hidden"] !== true) return;
      element.hidden = true;
      this.#settled();
    });
  }
}

function write(element: HTMLElement, name: string, value: unknown, previous: unknown): void {
  if (name === "style") return writeStyle(element.style, value as Style, previous as Style);
  if (PROPERTIES.has(name)) {
    const target = element as unknown as Props;
    const next = value ?? "";
    // Writing an unchanged value would move the text cursor in some browsers.
    if (target[name] !== next) target[name] = next;
    return;
  }
  const isMeaningfulBoolean = name.startsWith("aria-") || name.startsWith("data-");
  if (value === null || value === undefined || (value === false && !isMeaningfulBoolean)) element.removeAttribute(name);
  else element.setAttribute(name, value === true && !isMeaningfulBoolean ? "" : String(value));
}

type Style = Readonly<Record<string, string | number | null | undefined>> | undefined;

function writeStyle(style: CSSStyleDeclaration, next: Style, previous: Style): void {
  for (const name of new Set([...Object.keys(previous ?? {}), ...Object.keys(next ?? {})])) {
    const value = next?.[name];
    const property = name.startsWith("--") ? name : name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
    if (value === null || value === undefined) style.removeProperty(property);
    else if (value !== previous?.[name]) style.setProperty(property, String(value));
  }
}
