import {
  blockOf,
  NO_NODE,
  readPatches,
  ROOT_NODE,
  slotOf,
  type EventMessage,
  type EventSnapshot,
  type NodeId,
  type PatchBatch,
  type PatchHandler,
  type TemplateElement,
  type TemplateId,
} from "@harpy/protocol";
import { Copy, type Owner } from "./copy.ts";
import { waitsForComposition, watchComposition } from "./composition.ts";
import { applyNotes, takeNotes, type Note } from "./kept-content.ts";
import { addOwnListeners, shareListeners } from "./listeners.ts";
import { moveNode } from "./move.ts";
import { watchDefault } from "./prevent-default.ts";
import { snapshotEvent } from "./snapshot.ts";
import { Template } from "./template.ts";

/** The properties the user has just edited. A custom element reports `value` with `valuechange`, `open` with `openchange`. */
function editedProperties(eventType: string): readonly string[] {
  if (eventType === "input" || eventType === "change") return ["value", "checked"];
  return eventType.endsWith("change") ? [eventType.slice(0, -"change".length)] : [];
}

/** The only code that writes to the DOM. It touches exactly the nodes a batch names. */
export class DomApplier {
  readonly #patches: DomPatches;

  constructor(container: Element, dispatch: (message: EventMessage) => void) {
    this.#patches = new DomPatches(container, dispatch);
  }

  /** Applies single patches at once, for a view that runs in step with the page. */
  get direct(): PatchHandler {
    // Such a view has always seen every event.
    this.#patches.seen = Infinity;
    return this.#patches;
  }

  /** How many blocks of nodes are currently held, for leak checks. */
  get size(): number {
    return this.#patches.size;
  }

  /** The number of the last event passed on, or 0. */
  get sent(): number {
    return this.#patches.sent;
  }

  /** Applies a batch that takes events up to number `seen` into account. */
  apply(batch: PatchBatch, seen: number): void {
    this.#patches.seen = seen;
    readPatches(batch, this.#patches);
  }
}

class DomPatches implements PatchHandler, Owner {
  seen = 0;
  sent = 0;
  readonly container: Element;
  readonly #copies = new Map<number, Copy>();
  readonly #templates = new Map<TemplateId, Template>();
  /** Per node and lower-case property, because the user as well as the view can set them. */
  readonly #lastEdits = new WeakMap<Node, Map<string, number>>();
  /** The last values that the view wrote, to tell them from what a person entered. */
  readonly #written = new WeakMap<Node, Map<string, unknown>>();
  readonly #findWritten = (node: Node, property: string) => this.#written.get(node)?.get(property);
  readonly #parked = new Map<number, Note[]>();
  #latest: Copy;
  readonly #dispatch: (message: EventMessage) => void;

  constructor(container: Element, dispatch: (message: EventMessage) => void) {
    this.container = container;
    this.#dispatch = dispatch;
    watchComposition(container.ownerDocument);
    this.#latest = this.#hold(ROOT_NODE, container, null);
  }

  get size(): number {
    return this.#copies.size;
  }

  defineTemplate(id: TemplateId, root: TemplateElement): void {
    const template = new Template(this.container.ownerDocument, root);
    this.#templates.set(id, template);
    shareListeners(this.container, template);
    for (const name of template.attributeNames) watchDefault(this.container, name);
  }

  dropTemplate(id: TemplateId): void {
    this.#templates.delete(id);
  }

  createCopy(id: NodeId, templateId: TemplateId): void {
    const template = this.#templates.get(templateId);
    if (template === undefined) throw new Error(`Patch refers to unknown template ${templateId}`);
    const copy = this.#remember(template.createCopy(this, blockOf(id)));
    if (template.isActive) copy.keepSlots();
    if (template.needsListeners) addOwnListeners(copy, template);
  }

  createText(id: NodeId, text: string): void {
    this.#hold(id, this.container.ownerDocument.createTextNode(text), null);
  }

  insert(parent: NodeId, id: NodeId, before: NodeId): void {
    const outer = this.#copy(parent);
    outer.hasContent = true;
    const place = outer.nodeAt(slotOf(parent));
    const node = this.#node(id);
    const next = before === NO_NODE ? null : this.#node(before);
    if (node.parentNode === null) place.insertBefore(node, next);
    else moveNode(place, node, next);
  }

  remove(id: NodeId): void {
    const copy = this.#copy(id);
    copy.node.parentNode?.removeChild(copy.node);
    this.#release(copy);
  }

  park(kept: number, id: NodeId): void {
    const notes = this.#parked.get(kept) ?? [];
    this.#parked.set(kept, notes);
    takeNotes(this.#copy(id), this, this.#findWritten, notes);
    this.remove(id);
  }

  restore(kept: number): void {
    const notes = this.#parked.get(kept);
    this.#parked.delete(kept);
    if (notes !== undefined) applyNotes(notes, this, block => this.#copies.get(block), this.#findWritten);
  }

  removeAll(parent: NodeId, ids: readonly NodeId[]): void {
    for (const id of ids) this.#release(this.#copy(id));
    this.#node(parent).textContent = "";
  }

  keepSlots(id: NodeId): void {
    this.#copy(id).keepSlots();
  }

  setText(id: NodeId, text: string): void {
    this.#copy(id).setText(slotOf(id), text);
  }

  setAttribute(id: NodeId, name: string, value: string): void {
    watchDefault(this.container, name);
    (this.#node(id) as Element).setAttribute(name, value);
  }

  removeAttribute(id: NodeId, name: string): void {
    (this.#node(id) as Element).removeAttribute(name);
  }

  setProperty(id: NodeId, name: string, value: string | boolean): void {
    this.#writeProperty(this.#node(id), name, value);
  }

  #writeProperty(node: Node, name: string, value: string | boolean): void {
    // The view had not seen the latest edit yet. Its answer to that edit is on its way.
    if ((this.#lastEdits.get(node)?.get(name.toLowerCase()) ?? 0) > this.seen) return;
    // Writing now would end the composition with half a word.
    if (waitsForComposition(node, name, () => this.#writeProperty(node, name, value))) return;
    const written = this.#written.get(node) ?? new Map<string, unknown>();
    this.#written.set(node, written.set(name, value));
    const element = node as unknown as Record<string, unknown>;
    // Writing an unchanged value would move the text cursor in some browsers.
    if (element[name] !== value) element[name] = value;
  }

  passOn(id: NodeId, node: Node, event: Event): void {
    // The feature may be far away, and by the time it answers the browser would have left the page.
    if (event.type === "submit") event.preventDefault();
    const number = ++this.sent;
    for (const property of editedProperties(event.type)) this.#rememberEdit(node, property, number);
    this.#dispatch({ node: id, event: snapshotEvent(event, node), number });
  }

  #rememberEdit(node: Node, property: string, number: number): void {
    const edits = this.#lastEdits.get(node) ?? new Map<string, number>();
    this.#lastEdits.set(node, edits.set(property, number));
  }

  dispatch(id: NodeId, event: EventSnapshot): void {
    this.#dispatch({ node: id, event, number: ++this.sent });
  }

  #hold(id: NodeId, node: Node, template: Template | null): Copy {
    return this.#remember(new Copy(this, blockOf(id), node, template));
  }

  #remember(copy: Copy): Copy {
    this.#copies.set(copy.block, copy);
    this.#latest = copy;
    return copy;
  }

  #release(copy: Copy): void {
    this.#copies.delete(copy.block);
    if (this.#latest === copy) this.#latest = this.#copy(ROOT_NODE);
    if (copy.hasContent) this.#releaseInside(copy.node);
  }

  #releaseInside(node: Node): void {
    for (let child = node.firstChild; child !== null; child = child.nextSibling) {
      const copy = Copy.startingAt(child);
      if (copy?.owner === this) this.#release(copy);
      else this.#releaseInside(child);
    }
  }

  #copy(id: NodeId): Copy {
    const block = blockOf(id);
    // A new copy is filled right after it is made.
    if (this.#latest.block === block) return this.#latest;
    const copy = this.#copies.get(block);
    if (copy === undefined) throw new Error(`Patch refers to unknown node ${id}`);
    return copy;
  }

  #node(id: NodeId): Node {
    return this.#copy(id).nodeAt(slotOf(id));
  }
}
