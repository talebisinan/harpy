import { VanillaMachine, normalizeProps } from "@zag-js/vanilla";
import {
  capitalize, eventType, hostTag, itemAttribute, partToken, PARTS_ATTRIBUTE, stateEvent, type Definition,
} from "../definition.ts";
import type { Api, Behavior, BehaviorHost, ItemProps, PartContext, Props } from "./behavior.ts";
import { GeneratedParts } from "./generated-parts.ts";
import { PartProps } from "./part-props.ts";
import { installPageSupport } from "./page-support.ts";

let nextId = 1;

interface Part {
  readonly name: string;
  readonly element: HTMLElement;
}

/**
 * Registers the custom element that brings the parts inside it to life. The
 * feature only describes parts and hears about results. Everything in between
 * happens here on the page, so it never waits for a feature that is busy or far away.
 */
export function defineHost(behavior: Behavior): void {
  const { definition } = behavior;
  // The same file can be in two bundles.
  if (customElements.get(hostTag(definition)) !== undefined) return;
  installPageSupport();
  const states = Object.keys(definition.state);

  class Host extends HTMLElement {
    readonly #values = new Map<string, string>();
    #running: RunningComponent | null = null;

    connectedCallback(): void {
      if (this.#running !== null) return;
      for (const name of ["options", ...states]) this.#adoptEarlyValue(name);
      this.#running = new RunningComponent(this, behavior, this.#values);
    }

    disconnectedCallback(): void {
      // A moved element is back before this runs and keeps its state.
      queueMicrotask(() => {
        if (this.isConnected) return;
        this.#running?.stop();
        this.#running = null;
      });
    }

    get component(): BehaviorHost | null {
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

class RunningComponent implements BehaviorHost {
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
  /** By the id that the machine expects. */
  readonly #elementsById = new Map<string, HTMLElement>();
  #options: Props = {};
  #settings: Props = {};
  #inspected: Props = {};
  #parts: readonly Part[] = [];
  #api: Api = {};
  #refreshPlanned = false;
  #stopped = false;

  constructor(element: HTMLElement, behavior: Behavior, values: Map<string, string>) {
    const { definition } = behavior;
    this.element = element;
    this.#behavior = behavior;
    this.#values = values;
    this.#itemAttribute = itemAttribute(definition);
    this.#partSelector = `[${PARTS_ATTRIBUTE}*="${definition.scope}."]`;
    this.#takeOptions(parse(values.get("options")));
    this.#parts = this.#findParts();
    this.#inspected = behavior.inspect?.(this, this.#options) ?? {};

    const fixed = { id: `harpy-${nextId++}`, ...this.#initialValues(), ...this.#callbacks() };
    this.machine = new VanillaMachine(behavior.machine, () => ({ ...fixed, ...this.#options, ...this.#settings, ...this.#inspected }));
    this.#findByCurrentId();
    // The machine looks for its parts by id as soon as it starts.
    this.refresh();
    this.machine.subscribe(() => this.#planRefresh());
    this.machine.start();
    behavior.connected?.(this);
    this.refresh();

    this.#observer = new MutationObserver(records => {
      if (records.some(record => this.#concernsParts(record))) this.#planRefresh();
    });
    this.#observer.observe(element, {
      subtree: true, childList: true, characterData: behavior.inspect !== undefined,
      attributes: true, attributeFilter: [PARTS_ATTRIBUTE, this.#itemAttribute],
    });
  }

  get api(): Api {
    return this.#api;
  }

  get parent(): RunningComponent | null {
    const around = this.element.parentElement?.closest(this.element.localName) as { component?: RunningComponent } | null | undefined;
    return around?.component ?? null;
  }

  partsNamed(name: string): readonly HTMLElement[] {
    return this.#parts.filter(part => part.name === name).map(({ element }) => element);
  }

  itemOf(part: HTMLElement): ItemProps {
    const source = part.closest(`[${this.#itemAttribute}]`);
    if (source === null || !this.element.contains(source)) return {};
    return parse(source.getAttribute(this.#itemAttribute)!) as ItemProps;
  }

  /** Takes over a value that the feature has set. */
  update(name: string, json: string): void {
    const value = parse(json);
    if (name === "options") {
      this.#takeOptions(value);
      // Also makes the machine react to settings that it watches.
      this.machine.updateProps({});
      return this.#planRefresh();
    }
    if (value === undefined || json === JSON.stringify(this.#toPlain(name, this.#api[name]))) return;
    const forMachine = this.#toMachine(name, value);
    this.#incoming.set(name, JSON.stringify(this.#toPlain(name, forMachine)));
    // The machine answers within a few microtasks, or not at all if nothing changes.
    setTimeout(() => this.#incoming.delete(name));
    const setter = this.#behavior.setters?.[name] ?? `set${capitalize(name)}`;
    (this.#api[setter] as (value: unknown) => void)(forMachine);
  }

  refresh(): void {
    if (this.#stopped) return;
    this.#parts = this.#findParts();
    this.#inspect();
    this.#api = this.#behavior.connect(this.machine.service, normalizeProps);
    for (const part of this.#parts) this.#refreshPart(part);
    this.#partProps.keepOnly(new Set(this.#parts.map(({ element }) => element)));
    this.#generated.forgetRemoved();
    this.#showTopLayer();
  }

  #takeOptions(options: unknown): void {
    this.#options = (options ?? {}) as Props;
    this.#settings = this.#behavior.settings?.(this.#options) ?? {};
  }

  #inspect(): void {
    const inspected = this.#behavior.inspect?.(this, this.#options) ?? this.#inspected;
    if (isSame(inspected, this.#inspected)) return;
    this.#inspected = inspected;
    this.machine.updateProps({});
  }

  stop(): void {
    this.#stopped = true;
    this.#observer.disconnect();
    this.machine.stop();
    this.#partProps.releaseAll();
    this.#generated.releaseAll();
  }

  #planRefresh(): void {
    if (this.#refreshPlanned) return;
    this.#refreshPlanned = true;
    queueMicrotask(() => {
      this.#refreshPlanned = false;
      this.refresh();
    });
  }

  #refreshPart({ name, element }: Part): void {
    const { definition, parts, text, fill } = this.#behavior;
    const context: PartContext = { api: this.#api, item: this.itemOf(element), element, host: this };
    // Before the props, because the value of a select needs its options.
    const generated = fill?.[name]?.(context) ?? null;
    if (generated !== null) this.#generated.fill(element, generated);
    const props = parts?.[name]?.(context) ?? (this.#api[`get${capitalize(name)}Props`] as (item: ItemProps) => Props)(context.item);
    const isPrimary = element.dataset["scope"] === definition.scope;

    const givenId = props["id"] as string | undefined;
    // Items are found by their id, so they need the one from the machine. Other parts keep their own.
    if (givenId !== undefined && (element.id === "" || (isPrimary && isItem(context.item)))) element.id = givenId;
    if (givenId !== undefined) this.#elementsById.set(givenId, element);
    const { id: _, ...others } = props;
    this.#partProps.apply(element, this.#withCurrentIds(others), isPrimary);

    const content = text?.[name]?.(context);
    if (content !== undefined && element.textContent !== content) element.textContent = content;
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

  #findParts(): Part[] {
    const { definition } = this.#behavior;
    const names = new Map([...Object.keys(definition.parts), ...includedParts(definition)]
      .map(name => [partToken(definition, name), name]));
    const found: Part[] = [];
    for (const element of this.element.querySelectorAll<HTMLElement>(this.#partSelector)) {
      if (element.closest(this.element.localName) !== this.element) continue;
      for (const token of element.getAttribute(PARTS_ATTRIBUTE)!.split(" ")) {
        const name = names.get(token);
        if (name !== undefined) found.push({ name, element });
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
    return convert === undefined || plain === undefined || plain === null ? plain : convert(plain);
  }

  #toPlain(name: string, value: unknown): unknown {
    const conversion = this.#behavior.conversions?.[name];
    return conversion === undefined || value === undefined || value === null ? value : conversion.toPlain(value);
  }

  #toPlainDetail(detail: Props): Props {
    if (this.#behavior.conversions === undefined) return detail;
    return Object.fromEntries(Object.entries(detail).map(([name, value]) => [name, this.#toPlain(name, value)]));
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

const isSame = (a: Props, b: Props): boolean =>
  a === b || (Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(name => Object.is(a[name], b[name])));

const isItem = (item: ItemProps): boolean => Object.keys(item).length > 0;

const includedParts = ({ parts }: Definition): string[] =>
  Object.values(parts).flatMap(({ includes }) => (includes === undefined ? [] : [includes]));

function parse(json: string | undefined): unknown {
  return json === undefined || json === "" ? undefined : JSON.parse(json);
}
