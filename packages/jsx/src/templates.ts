import type { Namespace, PatchHandler, TemplateElement, TemplateId, TemplateNode } from "@harpy/protocol";
import { SLOTS } from "@harpy/protocol";
import { attributeText, isProperty } from "./attributes.ts";
import type { Child, ElementNode, JsxNode } from "./nodes.ts";

/*
 * Rows of a list look alike: the same tags and classes with other texts. This
 * file finds out which parts stay the same by comparing what is rendered at one
 * site with what was rendered there before. The fixed parts become a template
 * that the page clones, and only the rest is written for each copy.
 */

/** Marks for the parts of a shape that are filled in for each copy. */
const VARYING = Symbol("varying");
const LIVE = Symbol("live");
const EVENT = Symbol("event");
/** Anything that can have any number of nodes: components, lists and arrays. */
const NESTED = Symbol("nested");
const NOTHING = Symbol("nothing");

/** A mark, or the value itself where all copies so far had the same. */
type PropShape = unknown;
type ChildShape = string | symbol | ElementShape;

interface ElementShape {
  readonly tag: string;
  readonly manyChildren: boolean;
  readonly children: readonly ChildShape[];
  readonly names: readonly string[];
  readonly props: readonly PropShape[];
}

/** A place in a template that is filled in for each copy. */
export type Hole =
  | { readonly kind: "text"; readonly slot: number }
  | { readonly kind: "attribute"; readonly slot: number; readonly name: string }
  | { readonly kind: "liveAttribute"; readonly slot: number; readonly name: string }
  | EventHole
  | LiveChildHole
  | NestedHole;

export interface EventHole {
  readonly kind: "event";
  readonly slot: number;
  readonly type: string;
}

export interface LiveChildHole {
  readonly kind: "liveChild";
  /** The text that shows the content, or that it goes before when it is more than text. */
  readonly slot: number;
  readonly parent: number;
  readonly tag: string;
  readonly namespace: Namespace;
  readonly site: Site;
}

interface NestedHole {
  readonly kind: "nested";
  readonly parent: number;
  /** The empty text that content goes before, or null when it goes last. */
  readonly end: number | null;
  /** Whether the parent has no other children. */
  readonly alone: boolean;
  /** What the parent is. */
  readonly tag: string;
  readonly namespace: Namespace;
  readonly site: Site;
}

export interface Plan {
  readonly template: TemplateId;
  readonly holes: readonly Hole[];
  readonly events: readonly EventHole[];
  /** Where in `holes` each of `events` is. */
  readonly eventPositions: readonly number[];
  /** Whether content will push slots away from where the template has them. */
  readonly movesSlots: boolean;
}

/** Collects the values for the holes of one copy. Reused, because lists fill thousands of copies. */
export class HoleValues {
  readonly #values: unknown[] = [];
  #count = 0;

  add(value: unknown): void {
    this.#values[this.#count++] = value;
  }

  at(position: number): unknown {
    return this.#values[position];
  }

  clear(): void {
    // Emptied but not shortened, so that the next copy finds room.
    for (let i = 0; i < this.#count; i++) this.#values[i] = undefined;
    this.#count = 0;
  }
}

interface KnownPlan extends Plan {
  readonly shape: ElementShape;
}

const MAX_PLANS = 16;
/** Each node can need a slot. Elements after this many become templates of their own. */
const SPLIT_AFTER = SLOTS / 2;

/** A spot in the JSX. What it renders usually looks the same every time. */
export class Site {
  #plans: KnownPlan[] = [];

  /** Finds or makes the plan for `node` and puts the values for its holes into `values`. */
  planFor(node: ElementNode, namespace: Namespace, values: HoleValues, patches: PatchHandler, nextId: () => TemplateId): Plan {
    for (const plan of this.#plans) {
      if (matches(plan.shape, node, values)) return plan;
      values.clear();
    }
    let shape: ElementShape | null = null;
    for (let i = 0; i < this.#plans.length && shape === null; i++) {
      shape = describe(node, { nodes: 0 }, this.#plans[i]!.shape);
      if (shape !== null) this.#drop(i, patches);
    }
    if (this.#plans.length === MAX_PLANS) this.#drop(0, patches);

    shape ??= describe(node, { nodes: 0 }, null)!;
    const { root, ...plan } = compile(shape, namespace, nextId());
    patches.defineTemplate(plan.template, root);
    this.#plans.push(plan);
    if (!matches(shape, node, values)) throw new Error("A new template does not fit its own source");
    return plan;
  }

  #drop(index: number, patches: PatchHandler): void {
    const [plan] = this.#plans.splice(index, 1);
    patches.dropTemplate(plan!.template);
    for (const hole of plan!.holes) if ("site" in hole) hole.site.#dropAll(patches);
  }

  #dropAll(patches: PatchHandler): void {
    while (this.#plans.length > 0) this.#drop(0, patches);
  }
}

/** Compares `node` with a shape and collects the values that fill its holes, children before attributes. */
function matches(shape: ElementShape, node: ElementNode, values: HoleValues): boolean {
  if (shape.tag !== node.tag || shape.manyChildren !== node.manyChildren) return false;
  const { props } = node;
  if (shape.manyChildren) {
    const children = props["children"] as readonly Child[];
    if (children.length !== shape.children.length) return false;
    for (let i = 0; i < children.length; i++) {
      if (!childMatches(shape.children[i]!, children[i], values)) return false;
    }
  } else if (!childMatches(shape.children[0]!, props["children"] as Child, values)) {
    return false;
  }

  let position = 0;
  for (const name in props) {
    if (name === "children") continue;
    if (shape.names[position] !== name) return false;
    const expected = shape.props[position++];
    const value = props[name];
    if (typeof expected !== "symbol") {
      if (!Object.is(expected, value)) return false;
    } else {
      if ((expected === VARYING) === (typeof value === "function")) return false;
      values.add(value);
    }
  }
  return position === shape.names.length;
}

function childMatches(shape: ChildShape, child: Child, values: HoleValues): boolean {
  if (typeof shape === "string") return isText(child) && String(child) === shape;
  if (typeof shape === "object") return isElement(child) && matches(shape, child, values);
  if (shape === NOTHING) return isNothing(child);
  if (isNothing(child)) return false;
  if (shape === VARYING ? !isText(child) : shape === LIVE ? typeof child !== "function" : !isNested(child)) return false;
  values.add(child);
  return true;
}

/**
 * Works out the shape of `node`. With an `earlier` shape, the result covers
 * both, or is null when they differ in more than values.
 */
function describe(node: ElementNode, size: { nodes: number }, earlier: ElementShape | null): ElementShape | null {
  const { tag, props, manyChildren } = node;
  const names = Object.keys(props).filter(name => name !== "children");
  const children = childrenOf(node);
  size.nodes++;
  if (earlier !== null) {
    const same = earlier.tag === tag && earlier.manyChildren === manyChildren &&
      earlier.children.length === children.length &&
      earlier.names.length === names.length && names.every((name, i) => name === earlier.names[i]);
    if (!same) return null;
  }

  const childShapes: ChildShape[] = [];
  for (const [i, child] of children.entries()) {
    const shape = describeChild(child, size, earlier === null ? null : earlier.children[i]!);
    if (shape === null) return null;
    childShapes.push(shape);
  }
  const propShapes: PropShape[] = [];
  for (const [i, name] of names.entries()) {
    const shape = describeProp(name, props[name]);
    const before = earlier === null ? shape : earlier.props[i];
    if (Object.is(shape, before)) propShapes.push(shape);
    else if ([shape, before].some(each => each === LIVE || each === EVENT)) return null;
    else propShapes.push(VARYING);
  }
  return { tag, manyChildren, children: childShapes, names, props: propShapes };
}

function describeChild(child: Child, size: { nodes: number }, earlier: ChildShape | null): ChildShape | null {
  if (isElement(child)) {
    if (earlier === NESTED || (earlier === null && size.nodes >= SPLIT_AFTER)) return NESTED;
    return earlier === null || typeof earlier === "object" ? describe(child, size, earlier) : null;
  }
  size.nodes++;
  const shape =
    isNothing(child) ? NOTHING : isText(child) ? String(child) : typeof child === "function" ? LIVE : NESTED;
  if (shape === NESTED) assertRenderable(child);
  if (earlier === null || earlier === shape) return shape;
  const bothText = typeof shape === "string" && (typeof earlier === "string" || earlier === VARYING);
  return bothText ? VARYING : null;
}

function describeProp(name: string, value: unknown): PropShape {
  if (/^on/i.test(name)) {
    if (value === undefined) return undefined;
    // Also keeps strings out of inline handlers such as onclick="...".
    if (typeof value !== "function") throw new TypeError(`${name} must be a function`);
    return EVENT;
  }
  if (typeof value === "function") return LIVE;
  // A cloned element does not keep its properties. An object is a new one each time.
  return isProperty(name) || (typeof value === "object" && value !== null) ? VARYING : value;
}

/** Turns a shape into a template and the list of its holes, in the order `matches` collects their values. */
function compile(shape: ElementShape, namespace: Namespace, template: TemplateId): KnownPlan & { root: TemplateElement } {
  const holes: Hole[] = [];
  let slots = 0;

  const element = ({ tag, children, names, props }: ElementShape, outer: Namespace, isRoot: boolean): TemplateElement => {
    const own = tag === "svg" ? "svg" : tag === "math" ? "mathml" : outer;
    const inner = tag === "foreignObject" ? "html" : own;
    let slot = isRoot ? slots++ : null;
    const needSlot = (): number => (slot ??= slots++);

    const nodes: TemplateNode[] = [];
    const visible = children.filter(child => child !== NOTHING);
    for (const [i, child] of visible.entries()) {
      if (typeof child === "string") {
        nodes.push({ slot: null, text: child });
      } else if (typeof child === "object") {
        nodes.push(element(child, inner, false));
      } else if (child === NESTED) {
        const end = i === visible.length - 1 ? null : slots++;
        if (end !== null) nodes.push({ slot: end, text: "" });
        holes.push({ kind: "nested", parent: needSlot(), end, alone: visible.length === 1, tag, namespace: inner, site: new Site() });
      } else {
        const text = slots++;
        nodes.push({ slot: text, text: "" });
        if (child === VARYING) holes.push({ kind: "text", slot: text });
        else holes.push({ kind: "liveChild", slot: text, parent: needSlot(), tag, namespace: inner, site: new Site() });
      }
    }

    const attributes: [string, string][] = [];
    const events: string[] = [];
    for (const [i, name] of names.entries()) {
      const prop = props[i];
      if (prop === EVENT) {
        const type = name.slice(2).toLowerCase();
        events.push(type);
        holes.push({ kind: "event", slot: needSlot(), type });
      } else if (prop === LIVE || prop === VARYING) {
        holes.push({ kind: prop === LIVE ? "liveAttribute" : "attribute", slot: needSlot(), name });
      } else {
        const text = attributeText(name, prop);
        if (text !== null) attributes.push([name, text]);
      }
    }
    return { tag, namespace: own, slot, attributes, events, children: nodes };
  };

  const root = element(shape, namespace, true);
  if (slots > SLOTS) throw new Error(`<${shape.tag}> has too many live parts. Move some of them into a component`);
  const events = holes.filter(hole => hole.kind === "event");
  return {
    root,
    template,
    shape,
    holes,
    events,
    eventPositions: events.map(hole => holes.indexOf(hole)),
    movesSlots: holes.some(hole => hole.kind === "nested" && hole.end !== null),
  };
}

function childrenOf({ props, manyChildren }: ElementNode): readonly Child[] {
  const children = props["children"] as Child;
  return manyChildren ? (children as readonly Child[]) : [children];
}

export function isNothing(child: Child): child is null | undefined | boolean {
  return child === null || child === undefined || typeof child === "boolean";
}

function isText(child: Child): child is string | number | bigint {
  return typeof child === "string" || typeof child === "number" || typeof child === "bigint";
}

function isElement(child: Child): child is ElementNode {
  return typeof child === "object" && child !== null && (child as JsxNode).kind === "element";
}

/** Elements count too: a very large piece is split at some of them. */
function isNested(child: Child): boolean {
  return typeof child === "object" && child !== null;
}

export function assertRenderable(child: Child): void {
  if (Array.isArray(child) || ["element", "component", "list", "virtualList", "kept", "guarded"].includes((child as JsxNode).kind)) return;
  throw new TypeError("Objects cannot be rendered. Convert the value to a string first");
}
