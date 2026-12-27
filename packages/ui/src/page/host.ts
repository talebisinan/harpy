import type { Machine } from "@zag-js/core";
import { VanillaMachine, normalizeProps } from "@zag-js/vanilla";
import {
  capitalize, eventType, hostTag, itemAttribute, partToken, PARTS_ATTRIBUTE, stateEvent, type Definition,
} from "../definition.ts";
import type { Api, Behavior, ItemProps, PartContext, Props } from "./behavior.ts";
import { addMemberTag, FormMember, type FormHost, writeUnseen } from "./form.ts";
import { GeneratedParts } from "./generated-parts.ts";
import { PartProps } from "./part-props.ts";
import { installPageSupport } from "./page-support.ts";

let nextId = 1;

interface Part {
  readonly name: string;
  readonly element: HTMLElement;
  /** Whether the element is styled as this part. */
  readonly isPrimary: boolean;
  /** The id that the machine had for it last time. */
  givenId?: string;
}

/** The parts as they were found, until the elements change. */
interface Found {
  readonly parts: readonly Part[];
  readonly byName: ReadonlyMap<string, readonly HTMLElement[]>;
}

/**
 * Registers the custom element that brings the parts inside it to life. The
 * feature only describes parts and hears about results. Everything in between
 * happens here on the page, so it never waits for a feature that is busy or far away.
 */
export function defineHost(given: Behavior): void {
  const behavior = given.form === undefined ? given : { ...given, machine: withoutFormTracking(given.machine) };
  const { definition } = behavior;
  // The same file can be in two bundles.
  if (customElements.get(hostTag(definition)) !== undefined) return;
  installPageSupport();
  if (behavior.form !== undefined) addMemberTag(hostTag(definition));
  const states = Object.keys(definition.state);

  class Host extends HTMLElement {
    readonly #values = new Map<string, string>();
    /** What a reset goes back to. Kept here, because a component that leaves the page for a while starts again with its latest values. */
    readonly #firstValues = new Map<string, unknown>();
    #running: RunningComponent | null = null;

    connectedCallback(): void {
      if (this.#running !== null) return this.#running.moved();
      for (const name of ["options", ...states]) this.#adoptEarlyValue(name);
      this.#running = new RunningComponent(this, behavior, this.#values, this.#firstValues);
    }

    disconnectedCallback(): void {
      // A moved element is back before this runs and keeps its state.
      queueMicrotask(() => {
        if (this.isConnected) return;
        this.#running?.stop();
        this.#running = null;
      });
    }

    get component(): FormHost | null {
      return this.#running;
    }

    getValue(name: string): string {
      return this.#values.get(name) ?? "";
    }

    setValue(name: string, json: string): void {
      this.#values.set(name, json);
      this.#running?.update(name, json);
    }

    /** A property set before the element was defined hides the accessor below. */
    #adoptEarlyValue(name: string): void {
      if (!Object.hasOwn(this, name)) return;
      const target = this as unknown as Record<string, string>;
      const value = target[name]!;
      delete target[name];
      target[name] = value;
    }
  }

  for (const name of ["options", ...states]) {
    Object.defineProperty(Host.prototype, name, {
      get(this: Host) { return this.getValue(name); },
      set(this: Host, json: string) { this.setValue(name, json); },
    });
  }
  customElements.define(hostTag(definition), Host);
}

/** Included parts that only a form reads. */
const SENT = new Set(["hiddenInput", "itemHiddenInput", "hiddenSelect"]);

class RunningComponent implements FormHost {
  readonly element: HTMLElement;
  readonly machine: VanillaMachine<any>;
  readonly #behavior: Behavior;
  readonly #partProps = new PartProps(() => this.#showTopLayer());
  readonly #generated = new GeneratedParts();
  readonly #observer: MutationObserver;
  readonly #partSelector: string;
  readonly #itemAttribute: string;
  /** Values that the feature has set and that must not be reported back to it. */
  readonly #incoming = new Map<string, string>();
  readonly #values: Map<string, string>;
  readonly #firstValues: Map<string, unknown>;
  readonly #form: FormMember | null = null;
  /** By the id that the machine expects. */
  readonly #elementsById = new Map<string, HTMLElement>();
  #options: Props = {};
  #settings: Props = {};
  #fixed: Props = {};
  #inspected: Props = {};
  /** All of the above, and what the surroundings add. The machine asks for it all the time. */
  #given: Props = {};
  #found: Found | null = null;
  /** The parts that the last refresh was about. */
  #shown: Found | null = null;
  /** What `read` has found, by the function that reads and then by what it was asked about. */
  readonly #reads = new Map<Function, Map<unknown, unknown>>();
  #api: Api = {};
  #refreshPlanned = false;
  #stopped = false;

  constructor(element: HTMLElement, behavior: Behavior, values: Map<string, string>, firstValues: Map<string, unknown>) {
    const { definition } = behavior;
    this.element = element;
    this.#behavior = behavior;
    this.#values = values;
    this.#firstValues = firstValues;
    this.#itemAttribute = itemAttribute(definition);
    this.#partSelector = `[${PARTS_ATTRIBUTE}*="${definition.scope}."]`;
    // Watches from the start, so that nothing read before is kept when it has changed.
    this.#observer = new MutationObserver(records => this.#notice(records));
    this.#observer.observe(element, {
      subtree: true, childList: true, characterData: behavior.inspect !== undefined,
      attributes: true, attributeFilter: [PARTS_ATTRIBUTE, this.#itemAttribute],
    });
    this.#takeOptions(parse(values.get("options")));
    this.#inspected = behavior.inspect?.(this, this.#options) ?? {};
    if (behavior.form !== undefined) this.#form = new FormMember(this, behavior.form, () => this.#takeSurroundings());

    this.#fixed = { id: `harpy-${nextId++}`, ...this.#initialValues(), ...this.#callbacks() };
    this.#combine();
    this.machine = new VanillaMachine(behavior.machine, () => this.#given);
    for (const name of behavior.form?.values ?? []) {
      if (!firstValues.has(name)) firstValues.set(name, this.machine.service.context.initial(name) ?? null);
    }
    this.#findByCurrentId();
    // The machine looks for its parts by id as soon as it starts.
    this.#refreshNow();
    this.machine.subscribe(() => this.refresh());
    this.machine.start();
    behavior.connected?.(this);
    this.#refreshNow();
  }

  get api(): Api {
    return this.#api;
  }

  get options(): ItemProps {
    return this.#given;
  }

  get parent(): RunningComponent | null {
    const around = this.element.parentElement?.closest(this.element.localName) as { component?: RunningComponent } | null | undefined;
    return around?.component ?? null;
  }

  partsNamed(name: string): readonly HTMLElement[] {
    return this.#currentParts().byName.get(name) ?? [];
  }

  partsIn(element: HTMLElement, name: string): HTMLElement[] {
    const selector = `[${PARTS_ATTRIBUTE}~="${partToken(this.#behavior.definition, name)}"]`;
    const inside = [...element.querySelectorAll<HTMLElement>(selector)].filter(each => this.#isOwn(each));
    return element.matches(selector) ? [element, ...inside] : inside;
  }

  itemOf(part: HTMLElement): ItemProps {
    return this.read(this.#readItem, part);
  }

  read<Key, Result>(read: (host: RunningComponent, key: Key) => Result, key: Key): Result {
    this.#notice();
    let known = this.#reads.get(read);
    if (known === undefined) this.#reads.set(read, known = new Map());
    if (!known.has(key)) known.set(key, read(this, key));
    return known.get(key) as Result;
  }

  /** Takes over a value that the feature has set. */
  update(name: string, json: string): void {
    const value = parse(json);
    if (name === "options") {
      const before = this.#options;
      this.#takeOptions(value);
      this.#passOn();
      return this.#rewrite(before);
    }
    if (value === undefined || json === JSON.stringify(this.#toPlain(name, this.#api[name]))) return;
    const forMachine = this.#toMachine(name, value);
    this.#expect(name, forMachine);
    const setter = this.#behavior.setters?.[name] ?? `set${capitalize(name)}`;
    (this.#api[setter] as (value: unknown) => void)(forMachine);
  }

  /** The machine is about to get a value that the feature knows already. */
  #expect(name: string, forMachine: unknown): void {
    this.#incoming.set(name, JSON.stringify(this.#toPlain(name, forMachine)));
    // The machine answers within a few microtasks, or not at all if nothing changes.
    setTimeout(() => this.#incoming.delete(name));
  }

  /** Keeps the meaning of values that were written as the options before wanted them. */
  #rewrite(before: Props): void {
    const { context } = this.machine.service;
    for (const [name, { rewrite }] of Object.entries(this.#behavior.conversions ?? {})) {
      if (rewrite === undefined) continue;
      if (this.#firstValues.has(name)) this.#firstValues.set(name, rewrite(this.#firstValues.get(name), before, this.#options));
      const value = context.get(name);
      const next = rewrite(value, before, this.#options);
      if (next === value) continue;
      this.#expect(name, next);
      context.set(name, next);
    }
  }

  refresh(): void {
    if (this.#refreshPlanned) return;
    this.#refreshPlanned = true;
    queueMicrotask(() => {
      this.#notice();
      this.#refreshPlanned = false;
      this.#refreshNow();
    });
  }

  /** Called when the element is somewhere else in the page. */
  moved(): void {
    this.#form?.moved();
  }

  reset(): void {
    const { firstValue } = this.#behavior.form!;
    const { service } = this.machine;
    for (const [name, first] of this.#firstValues) {
      const next = firstValue?.(name, first, service) ?? first;
      const isShown = JSON.stringify(this.#toPlain(name, service.context.get(name)) ?? null) === JSON.stringify(this.#toPlain(name, next));
      if (!isShown) service.context.set(name, next);
    }
    this.#partProps.distrustFields();
    this.#refreshNow();
    this.keepWhatIsShown();
  }

  keepWhatIsShown(): void {
    this.#partProps.keepFields();
  }

  #refreshNow(): void {
    if (this.#stopped) return;
    const found = this.#currentParts();
    this.#inspect();
    const { service, release } = holdAnswers(this.machine.service);
    try {
      this.#api = this.#behavior.connect(service, normalizeProps);
      for (const part of found.parts) this.#refreshPart(part);
    } finally {
      release();
    }
    if (found !== this.#shown) this.#partProps.keepOnly(new Set(found.parts.map(({ element }) => element)));
    this.#shown = found;
    this.#generated.forgetRemoved();
    this.#showTopLayer();
    this.#behavior.refreshed?.(this);
  }

  #takeOptions(options: unknown): void {
    this.#options = (options ?? {}) as Props;
    this.#settings = this.#behavior.settings?.(this.#options) ?? {};
    this.#combine();
  }

  #combine(): void {
    this.#given = { ...this.#fixed, ...this.#options, ...this.#settings, ...this.#inspected, ...this.#form?.settings(this.#options) };
  }

  #takeSurroundings(): void {
    this.#combine();
    this.#passOn();
  }

  #passOn(): void {
    // Also makes the machine react to settings that it watches.
    this.machine.updateProps({});
    this.refresh();
  }

  #inspect(): void {
    const inspected = this.#behavior.inspect?.(this, this.#options) ?? this.#inspected;
    if (isSame(inspected, this.#inspected)) return;
    this.#inspected = inspected;
    this.#combine();
    this.machine.updateProps({});
  }

  stop(): void {
    this.#stopped = true;
    this.#form?.stop();
    this.#observer.disconnect();
    this.machine.stop();
    this.#partProps.releaseAll();
    this.#generated.releaseAll();
  }

  #refreshPart(part: Part): void {
    const { name, element, isPrimary } = part;
    const { parts, text, fill } = this.#behavior;
    const context: PartContext = { api: this.#api, item: this.itemOf(element), element, host: this };
    // Before the props, because the value of a select needs its options.
    const generated = fill?.[name]?.(context) ?? null;
    if (generated !== null) this.#generated.fill(element, generated);
    const props = parts?.[name]?.(context) ?? (this.#api[`get${capitalize(name)}Props`] as (item: ItemProps) => Props)(context.item);

    const givenId = props["id"] as string | undefined;
    // Items are found by their id, so they need the one from the machine. Other parts keep their own.
    // Asked only when something is new, because a long list has many ids that stay.
    if (givenId !== undefined && givenId !== part.givenId) {
      if (element.id === "" || (isPrimary && isItem(context.item))) element.id = givenId;
      this.#elementsById.set(givenId, element);
      part.givenId = givenId;
    }
    const { id: _, ...others } = props;
    // Nobody could do anything about a field that is missing but can only be read. Native ones do not ask for it either.
    if (SENT.has(name) && this.#given["readOnly"] === true) others["required"] = undefined;
    this.#partProps.apply(element, this.#withSurroundings(name, element, this.#withCurrentIds(others)), isPrimary);
    if (name === "hiddenInput" && "value" in props && props["checked"] === undefined) writeUnseen(element as HTMLInputElement, props["value"]);

    const content = text?.[name]?.(context);
    if (content !== undefined && element.textContent !== content) this.#writeText(element, content);
  }

  /** A text that the page writes is no change of the options, also in a part that carries what an option carries. */
  #writeText(element: HTMLElement, text: string): void {
    this.#notice();
    // Elements that the text replaces can have been parts, so that is a change like any other.
    const hadElements = element.firstElementChild !== null;
    element.textContent = text;
    if (!hadElements) this.#observer.takeRecords();
  }

  /** Lets the machine find a part that has an id of its own. */
  #findByCurrentId(): void {
    const { scope } = this.machine;
    const findInDocument = scope.getById.bind(scope);
    scope.getById = (<T extends Element>(id: string) => {
      const element = this.#elementsById.get(id);
      return (element?.isConnected ? element : findInDocument(id)) as T | null;
    }) as typeof scope.getById;
  }

  #withCurrentIds(props: Props): Props {
    for (const name of ["for", "aria-controls", "aria-labelledby", "aria-describedby", "aria-activedescendant"]) {
      const ids = props[name];
      if (typeof ids !== "string") continue;
      props[name] = ids.split(" ").map(id => this.#elementsById.get(id)?.id ?? id).join(" ");
    }
    return props;
  }

  #withSurroundings(name: string, element: HTMLElement, props: Props): Props {
    if (this.#form === null) return props;
    const isNamed = () => ["aria-label", "aria-labelledby"].some(attribute => this.#partProps.isFromElsewhere(element, attribute));
    return this.#form.describe(name, element, props, this.#given["invalid"] === true, isNamed);
  }

  /** Shows parts that belong above everything else, as long as the component is open. */
  #showTopLayer(): void {
    const { topLayer = [] } = this.#behavior.definition;
    const content = this.partsNamed("content")[0];
    for (const element of topLayer.flatMap(name => this.partsNamed(name))) {
      const decider = element.dataset["part"] === "positioner" ? content : element;
      const visible = decider !== undefined && !decider.hidden && element.isConnected;
      if (!element.popover) element.popover = "manual";
      if (element.matches(":popover-open") !== visible) element.togglePopover(visible);
    }
  }

  /** Forgets what was read from elements that have changed since, also if the observer has not said so yet. */
  #notice(records = this.#observer.takeRecords()): void {
    if (!records.some(record => this.#concernsParts(record))) return;
    this.#found = null;
    this.#reads.clear();
    this.refresh();
  }

  #currentParts(): Found {
    this.#notice();
    if (this.#found !== null) return this.#found;
    const parts = this.#findParts();
    const byName = new Map<string, HTMLElement[]>();
    for (const { name, element } of parts) {
      const named = byName.get(name);
      if (named === undefined) byName.set(name, [element]);
      else named.push(element);
    }
    return (this.#found = { parts, byName });
  }

  /** Whether an element is not inside a component of the same kind that is nested in this one. */
  #isOwn(element: Element): boolean {
    return element.closest(this.element.localName) === this.element;
  }

  #readItem(host: RunningComponent, part: HTMLElement): ItemProps {
    const source = part.closest(`[${host.#itemAttribute}]`);
    if (source === null || !host.element.contains(source)) return {};
    return parse(source.getAttribute(host.#itemAttribute)!) as ItemProps;
  }

  #findParts(): Part[] {
    const { definition } = this.#behavior;
    const names = new Map([...Object.keys(definition.parts), ...includedParts(definition)]
      .map(name => [partToken(definition, name), name]));
    const found: Part[] = [];
    for (const element of this.element.querySelectorAll<HTMLElement>(this.#partSelector)) {
      if (!this.#isOwn(element)) continue;
      const isPrimary = element.dataset["scope"] === definition.scope;
      for (const token of element.getAttribute(PARTS_ATTRIBUTE)!.split(" ")) {
        const name = names.get(token);
        if (name !== undefined) found.push({ name, element, isPrimary });
      }
    }
    return found;
  }

  #concernsParts({ type, target, addedNodes, removedNodes }: MutationRecord): boolean {
    if (type === "attributes") return true;
    const isInItem = () => (target instanceof Element ? target : target.parentElement)?.closest(`[${this.#itemAttribute}]`) != null;
    if (this.#behavior.inspect !== undefined && isInItem()) return true;
    return [...addedNodes, ...removedNodes].some(node =>
      node instanceof Element && (node.matches(this.#partSelector) || node.querySelector(this.#partSelector) !== null));
  }

  #initialValues(): Props {
    const { state } = this.#behavior.definition;
    return Object.fromEntries(Object.keys(state)
      .map(name => [`default${capitalize(name)}`, this.#toMachine(name, parse(this.#values.get(name)))])
      .filter(([, value]) => value !== undefined));
  }

  #toMachine(name: string, plain: unknown): unknown {
    const convert = this.#behavior.conversions?.[name]?.toMachine;
    return convert === undefined || plain === undefined || plain === null ? plain : convert(plain, this.#options);
  }

  #toPlain(name: string, value: unknown, detail: Props = {}): unknown {
    const conversion = this.#behavior.conversions?.[name];
    return conversion === undefined || value === undefined || value === null ? value : conversion.toPlain(value, this.#options, detail);
  }

  #toPlainDetail(detail: Props): Props {
    if (this.#behavior.conversions === undefined) return detail;
    return Object.fromEntries(Object.entries(detail).map(([name, value]) => [name, this.#toPlain(name, value, detail)]));
  }

  #callbacks(): Props {
    const { state, events } = this.#behavior.definition;
    const report = (type: string, detail: unknown) => this.element.dispatchEvent(new CustomEvent(type, { detail }));
    return Object.fromEntries([
      ...Object.entries(state).map(([name, callback]) => [callback, (given: unknown) => {
        const detail = this.#toPlainDetail(typeof given === "object" && given !== null ? given as Props : { [name]: given });
        const json = JSON.stringify(detail[name]);
        const isOwnChange = this.#incoming.get(name) !== json;
        this.#incoming.delete(name);
        this.#values.set(name, json);
        if (isOwnChange) report(stateEvent(name), detail);
      }]),
      ...(events as readonly string[]).map(event => [event, (detail: unknown) => report(eventType(event), this.#toPlainDetail((detail ?? {}) as Props))]),
    ]);
  }
}

/**
 * A service that asks the machine each thing only once until it is released. Nothing changes while the parts are
 * refreshed, but the machine builds all of its props for every question, and a long list asks thousands of times.
 */
function holdAnswers(service: VanillaMachine<any>["service"]) {
  let isHeld = true;
  const once = <Key, Answer>(ask: (key: Key) => Answer) => {
    const known = new Map<Key, Answer>();
    return (key: Key): Answer => {
      if (!isHeld) return ask(key);
      if (!known.has(key)) known.set(key, ask(key));
      return known.get(key)!;
    };
  };
  const context = { ...service.context, get: once(service.context.get) };
  // What handles events later uses the same service, and then it has to ask again.
  return { service: { ...service, prop: once(service.prop), context }, release: () => void (isHeld = false) };
}

const isSame = (a: Props, b: Props): boolean =>
  a === b || (Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(name => Object.is(a[name], b[name])));

const isItem = (item: ItemProps): boolean => Object.keys(item).length > 0;

const includedParts = ({ parts }: Definition): string[] =>
  Object.values(parts).flatMap(({ includes }) => (includes === undefined ? [] : [includes]));

/** The machines follow forms, too, but each in its own way and with gaps: some know no reset and some no fieldset, and none sees a fieldset further out. */
function withoutFormTracking(machine: Machine<any>): Machine<any> {
  const nothing = () => undefined;
  const { implementations } = machine;
  const effects = { ...implementations?.effects, trackFormControl: nothing, trackFormControlState: nothing };
  return { ...machine, implementations: { ...implementations, effects } } as Machine<any>;
}

function parse(json: string | undefined): unknown {
  return json === undefined || json === "" ? undefined : JSON.parse(json);
}
