import type { Namespace, PatchHandler, TemplateElement, TemplateId, TemplateNode } from "@harpy/protocol";
import { SLOTS } from "@harpy/protocol";
import { attributeText, isProperty } from "./attributes.ts";
import type { Child, ElementNode, JsxNode, PreparedNode } from "./nodes.ts";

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
/** A text in a prepared element. It is written into each copy, even while all copies have the same. */
const TEXT = Symbol("text");

/** A mark, or the value itself where all copies so far had the same. */
type PropShape = unknown;
type ChildShape = string | symbol | ElementShape;

interface ElementShape {
  readonly tag: string;
  readonly manyChildren: boolean;
  readonly children: readonly ChildShape[];
  readonly names: readonly string[];
  readonly props: readonly PropShape[];
  /** The fixed parts it came from, if a build prepared them. */
  readonly source?: ElementNode;
}

/** A place in a template that is filled in for each copy. */
export type Hole = { /** Where the value of this hole is among the values of a copy. */ readonly value: number } & (
  | { readonly kind: "text"; readonly slot: number }
  | { readonly kind: "attribute"; readonly slot: number; readonly name: string }
  | { readonly kind: "liveAttribute"; readonly slot: number; readonly name: string }
  | EventHole
  | LiveChildHole
  | NestedHole
  | FixedHole
);

export interface EventHole {
  readonly value: number;
  readonly kind: "event";
  readonly slot: number;
  readonly type: string;
}

export interface LiveChildHole {
  readonly value: number;
  readonly kind: "liveChild";
  /** The text that shows the content, or that it goes before when it is more than text. */
  readonly slot: number;
  readonly parent: number;
  readonly tag: string;
  readonly namespace: Namespace;
  readonly site: Site;
}

interface NestedHole {
  readonly value: number;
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

/** A property that a clone does not keep, though a prepared element always has the same. It takes no value. */
interface FixedHole {
  readonly value: number;
  readonly kind: "fixed";
  readonly slot: number;
  readonly name: string;
  readonly fixed: unknown;
}

export interface Plan {
  readonly template: TemplateId;
  readonly holes: readonly Hole[];
  /** The holes that are written into each copy, which leaves out the events. */
  readonly filled: readonly Hole[];
  readonly events: readonly EventHole[];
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
  /** For a prepared element, its fixed parts and what each of its values has to be like. */
  readonly form: ElementNode | null;
  readonly marks: readonly unknown[];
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
      if (plan.form !== null) continue;
      if (matches(plan.shape, node, values)) return plan;
      values.clear();
    }
    let shape: ElementShape | null = null;
    for (let i = 0; i < this.#plans.length && shape === null; i++) {
      if (this.#plans[i]!.form !== null) continue;
      shape = describe(node, { nodes: 0 }, this.#plans[i]!.shape);
      if (shape !== null) this.#drop(i, patches);
    }
    shape ??= describe(node, { nodes: 0 }, null)!;
    const plan = this.#add(shape, null, [], namespace, patches, nextId);
    if (!matches(shape, node, values)) throw new Error("A new template does not fit its own source");
    return plan;
  }

  /** Like `planFor`, for an element whose values are listed already. */
  planForPrepared({ form, values }: PreparedNode, namespace: Namespace, patches: PatchHandler, nextId: () => TemplateId): Plan {
    for (let i = 0; i < this.#plans.length; i++) {
      const plan = this.#plans[i]!;
      if (plan.form === form && fits(plan.marks, values)) return plan;
    }
    const given = marksOf(form, values);
    let marks: readonly unknown[] | null = null;
    for (let i = 0; i < this.#plans.length && marks === null; i++) {
      if (this.#plans[i]!.form !== form) continue;
      marks = mergeMarks(this.#plans[i]!.marks, given);
      if (marks !== null) this.#drop(i, patches);
    }
    marks ??= given;
    return this.#add(shapeOf(form, marks), form, marks, namespace, patches, nextId);
  }

  #add(
    shape: ElementShape, form: ElementNode | null, marks: readonly unknown[], namespace: Namespace,
    patches: PatchHandler, nextId: () => TemplateId,
  ): Plan {
    if (this.#plans.length === MAX_PLANS) this.#drop(0, patches);
    const { root, ...compiled } = compile(shape, namespace, nextId());
    patches.defineTemplate(compiled.template, root);
    const plan = { ...compiled, form, marks };
    this.#plans.push(plan);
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
  if (typeof shape === "object") {
    const element = isPrepared(child) ? asWritten(child) : child;
    return isElement(element) && matches(shape, element, values);
  }
  if (shape === NOTHING) return isNothing(child);
  if (isNothing(child)) return false;
  if (shape === VARYING ? !isText(child) : shape === LIVE ? typeof child !== "function" : !isNested(child)) return false;
  values.add(child);
  return true;
}

/** Calls back for each value that a prepared element takes, with the name of the prop it is for. */
function eachValue(form: ElementNode, take: (value: number, name: string | null) => void): void {
  for (const child of childrenOf(form)) {
    if (typeof child === "number") take(child, null);
    else if (isElement(child)) eachValue(child, take);
  }
  for (const name in form.props) {
    const value = form.props[name];
    if (name !== "children" && typeof value === "number") take(value, name);
  }
}

/** What `describe` would make of each value. */
function marksOf(form: ElementNode, values: readonly unknown[]): unknown[] {
  const marks = new Array<unknown>(values.length);
  eachValue(form, (i, name) => {
    const value = values[i];
    if (name !== null) {
      marks[i] = describeProp(name, value);
      return;
    }
    const child = value as Child;
    marks[i] = isNothing(child) ? NOTHING : isText(child) ? TEXT : typeof child === "function" ? LIVE : NESTED;
    if (marks[i] === NESTED) assertRenderable(child);
  });
  return marks;
}

/** Marks that cover both, or null when they differ in more than values. */
function mergeMarks(earlier: readonly unknown[], given: readonly unknown[]): unknown[] | null {
  const isValue = (mark: unknown) => typeof mark !== "symbol" || mark === VARYING;
  const marks: unknown[] = [];
  for (const [i, mark] of given.entries()) {
    if (Object.is(mark, earlier[i])) marks.push(mark);
    else if (isValue(mark) && isValue(earlier[i])) marks.push(VARYING);
    else return null;
  }
  return marks;
}

/** Whether a template made for `marks` can show `values`. */
function fits(marks: readonly unknown[], values: readonly unknown[]): boolean {
  for (let i = 0; i < marks.length; i++) {
    const mark = marks[i];
    const value = values[i];
    if (typeof value === "function") {
      if (mark !== LIVE && mark !== EVENT) return false;
    } else if (mark === TEXT) {
      if (!isText(value as Child)) return false;
    } else if (mark === NESTED) {
      if (!isNested(value as Child)) return false;
    } else if (mark === NOTHING) {
      if (!isNothing(value as Child)) return false;
    } else if (mark !== VARYING && !Object.is(mark, value)) {
      return false;
    }
  }
  return true;
}

function shapeOf(form: ElementNode, marks: readonly unknown[]): ElementShape {
  const { tag, props, manyChildren } = form;
  const names = Object.keys(props).filter(name => name !== "children");
  const children = childrenOf(form).map((child): ChildShape => {
    if (typeof child === "number") return marks[child] === TEXT ? VARYING : (marks[child] as symbol);
    if (isNothing(child)) return NOTHING;
    return isElement(child) ? shapeOf(child, marks) : String(child);
  });
  const propShapes = names.map(name => {
    const value = props[name];
    return typeof value === "number" ? marks[value] : describeProp(name, value);
  });
  return { tag, manyChildren, children, names, props: propShapes, source: form };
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

function describeChild(given: Child, size: { nodes: number }, earlier: ChildShape | null): ChildShape | null {
  // An element inside another one belongs to its template, also if a build prepared it.
  const child = isPrepared(given) ? asWritten(given) : given;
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
function compile(shape: ElementShape, namespace: Namespace, template: TemplateId): Plan & { shape: ElementShape; root: TemplateElement } {
  const holes: Hole[] = [];
  let slots = 0;

  const element = ({ tag, children, names, props, source }: ElementShape, outer: Namespace, isRoot: boolean): TemplateElement => {
    const own = tag === "svg" ? "svg" : tag === "math" ? "mathml" : outer;
    const inner = tag === "foreignObject" ? "html" : own;
    let slot = isRoot ? slots++ : null;
    const needSlot = (): number => (slot ??= slots++);

    const nodes: TemplateNode[] = [];
    const sources = source === undefined ? [] : childrenOf(source);
    const visible = children.map((child, i) => [child, sources[i]] as const).filter(([child]) => child !== NOTHING);
    for (const [i, [child, written]] of visible.entries()) {
      // Values that are collected while matching come in the order of the holes.
      const value = typeof written === "number" ? written : holes.length;
      if (typeof child === "string") {
        nodes.push({ slot: null, text: child });
      } else if (typeof child === "object") {
        nodes.push(element(child, inner, false));
      } else if (child === NESTED) {
        const end = i === visible.length - 1 ? null : slots++;
        if (end !== null) nodes.push({ slot: end, text: "" });
        holes.push({ kind: "nested", value, parent: needSlot(), end, alone: visible.length === 1, tag, namespace: inner, site: new Site() });
      } else {
        const text = slots++;
        nodes.push({ slot: text, text: "" });
        if (child === VARYING) holes.push({ kind: "text", value, slot: text });
        else holes.push({ kind: "liveChild", value, slot: text, parent: needSlot(), tag, namespace: inner, site: new Site() });
      }
    }

    const attributes: [string, string][] = [];
    const events: string[] = [];
    for (const [i, name] of names.entries()) {
      const prop = props[i];
      const written = source?.props[name];
      const value = typeof written === "number" ? written : holes.length;
      if (prop === VARYING && source !== undefined && typeof written !== "number") {
        holes.push({ kind: "fixed", value: -1, slot: needSlot(), name, fixed: written });
      } else if (prop === EVENT) {
        const type = name.slice(2).toLowerCase();
        events.push(type);
        holes.push({ kind: "event", value, slot: needSlot(), type });
      } else if (prop === LIVE || prop === VARYING) {
        holes.push({ kind: prop === LIVE ? "liveAttribute" : "attribute", value, slot: needSlot(), name });
      } else {
        const text = attributeText(name, prop);
        if (text !== null) attributes.push([name, text]);
      }
    }
    return { tag, namespace: own, slot, attributes, events, children: nodes };
  };

  const root = element(shape, namespace, true);
  if (slots > SLOTS) throw new Error(`<${shape.tag}> has too many live parts. Move some of them into a component`);
  // Texts that are written before anything else go into the model of the copy, before it is cloned.
  if (shape.source !== undefined) holes.sort((a, b) => Number(b.kind === "text") - Number(a.kind === "text"));
  const events = holes.filter(hole => hole.kind === "event");
  return {
    root,
    template,
    shape,
    holes,
    filled: holes.filter(hole => hole.kind !== "event"),
    events,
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

export function isPrepared(value: unknown): value is PreparedNode {
  return typeof value === "object" && value !== null && (value as JsxNode).kind === "prepared";
}

/** A prepared element with its values put back where they were written. */
export function asWritten({ form, values }: PreparedNode): ElementNode {
  const fill = (part: unknown) => (typeof part === "number" ? values[part] : part);
  const element = (node: ElementNode): ElementNode => {
    const children = childrenOf(node).map(child => (isElement(child) ? element(child) : (fill(child) as Child)));
    const props: Record<string, unknown> = {};
    for (const name in node.props) props[name] = fill(node.props[name]);
    props["children"] = node.manyChildren ? children : children[0];
    return { ...node, props };
  };
  return element(form);
}

/** Elements count too: a very large piece is split at some of them. */
function isNested(child: Child): boolean {
  return typeof child === "object" && child !== null;
}

export function assertRenderable(child: Child): void {
  if (Array.isArray(child) || ["element", "prepared", "component", "list", "virtualList", "kept", "guarded"].includes((child as JsxNode).kind)) return;
  throw new TypeError("Objects cannot be rendered. Convert the value to a string first");
}
