import { NAMESPACES, type TemplateElement, type TemplateNode } from "./templates.ts";

/**
 * Names one node. Every copy of a template gets a block of ids, one for each
 * possible slot, so a whole row needs only one entry in any lookup table.
 */
export type NodeId = number;
export type TemplateId = number;

/** The most nodes of one template that can be referred to. */
export const SLOTS = 512;

/** Stands for "no node", for example when appending instead of inserting before. */
export const NO_NODE: NodeId = 0;
/** The container that the view is mounted into. */
export const ROOT_NODE: NodeId = SLOTS;
export const FIRST_FREE_BLOCK = 2;

/** The first node of a block, or another one by its slot. */
export function nodeIn(block: number, slot = 0): NodeId {
  return block * SLOTS + slot;
}

export function blockOf(id: NodeId): number {
  return Math.floor(id / SLOTS);
}

export function slotOf(id: NodeId): number {
  return id % SLOTS;
}

/** Receives patches one by one, in the order they were written. */
export interface PatchHandler {
  defineTemplate(template: TemplateId, root: TemplateElement): void;
  /** The template will not be used again. Its copies stay. */
  dropTemplate(template: TemplateId): void;
  /** Copies a template. The copy still has to be inserted. */
  createCopy(id: NodeId, template: TemplateId): void;
  createText(id: NodeId, text: string): void;
  /** Also moves a node that is already in the document. */
  insert(parent: NodeId, id: NodeId, before: NodeId): void;
  /** Removes a node for good, together with everything inside it. */
  remove(id: NodeId): void;
  /** Removes a node like `remove`, and notes down what a person did in it until the part `kept` is restored. */
  park(kept: number, id: NodeId): void;
  /** Everything in the part `kept` is there again, with the ids it had. */
  restore(kept: number): void;
  /** Removes `ids`, which are all the children of `parent`. */
  removeAll(parent: NodeId, ids: readonly NodeId[]): void;
  /** Announces that nodes will come and go between the slots of this copy. */
  keepSlots(id: NodeId): void;
  setText(id: NodeId, text: string): void;
  setAttribute(id: NodeId, name: string, value: string): void;
  removeAttribute(id: NodeId, name: string): void;
  setProperty(id: NodeId, name: string, value: string | boolean): void;
}

/** A commit in a form that can be transferred to another thread without copying `ops`. */
export interface PatchBatch {
  readonly ops: Int32Array<ArrayBuffer>;
  /** All strings of the batch, joined. `ops` refers to them by their lengths, in order. */
  readonly text: string;
}

const Op = {
  DefineTemplate: 1,
  DropTemplate: 2,
  CreateCopy: 3,
  CreateText: 4,
  Insert: 5,
  Remove: 6,
  RemoveAll: 7,
  KeepSlots: 8,
  SetText: 9,
  SetAttribute: 10,
  RemoveAttribute: 11,
  SetStringProperty: 12,
  SetBooleanProperty: 13,
  Park: 14,
  Restore: 15,
} as const;

const TEXT_NODE = -1;
const NO_SLOT = -1;
const INITIAL_CAPACITY = 256;

export class PatchWriter implements PatchHandler {
  #ops = new Int32Array(INITIAL_CAPACITY);
  #length = 0;
  #strings: string[] = [];

  get isEmpty(): boolean {
    return this.#length === 0;
  }

  defineTemplate(template: TemplateId, root: TemplateElement): void {
    this.#number(Op.DefineTemplate);
    this.#number(template);
    this.#templateNode(root);
  }

  dropTemplate(template: TemplateId): void {
    this.#number(Op.DropTemplate);
    this.#number(template);
  }

  createCopy(id: NodeId, template: TemplateId): void {
    this.#number(Op.CreateCopy);
    this.#node(id);
    this.#number(template);
  }

  createText(id: NodeId, text: string): void {
    this.#number(Op.CreateText);
    this.#node(id);
    this.#string(text);
  }

  insert(parent: NodeId, id: NodeId, before: NodeId): void {
    this.#number(Op.Insert);
    this.#node(parent);
    this.#node(id);
    this.#node(before);
  }

  remove(id: NodeId): void {
    this.#number(Op.Remove);
    this.#node(id);
  }

  park(kept: number, id: NodeId): void {
    this.#number(Op.Park);
    this.#number(kept);
    this.#node(id);
  }

  restore(kept: number): void {
    this.#number(Op.Restore);
    this.#number(kept);
  }

  removeAll(parent: NodeId, ids: readonly NodeId[]): void {
    this.#number(Op.RemoveAll);
    this.#node(parent);
    this.#number(ids.length);
    for (const id of ids) this.#node(id);
  }

  keepSlots(id: NodeId): void {
    this.#number(Op.KeepSlots);
    this.#node(id);
  }

  setText(id: NodeId, text: string): void {
    this.#number(Op.SetText);
    this.#node(id);
    this.#string(text);
  }

  setAttribute(id: NodeId, name: string, value: string): void {
    this.#number(Op.SetAttribute);
    this.#node(id);
    this.#string(name);
    this.#string(value);
  }

  removeAttribute(id: NodeId, name: string): void {
    this.#number(Op.RemoveAttribute);
    this.#node(id);
    this.#string(name);
  }

  setProperty(id: NodeId, name: string, value: string | boolean): void {
    this.#number(typeof value === "string" ? Op.SetStringProperty : Op.SetBooleanProperty);
    this.#node(id);
    this.#string(name);
    if (typeof value === "string") this.#string(value);
    else this.#number(value ? 1 : 0);
  }

  /** Returns everything written so far and starts an empty batch. */
  take(): PatchBatch {
    const batch = { ops: this.#ops.subarray(0, this.#length), text: this.#strings.join("") };
    // The batch keeps the buffer, which may move to another thread.
    this.#ops = new Int32Array(INITIAL_CAPACITY);
    this.#length = 0;
    this.#strings = [];
    return batch;
  }

  #templateNode(node: TemplateNode): void {
    if ("text" in node) {
      this.#number(TEXT_NODE);
      this.#number(node.slot ?? NO_SLOT);
      this.#string(node.text);
      return;
    }
    this.#number(NAMESPACES.indexOf(node.namespace));
    this.#number(node.slot ?? NO_SLOT);
    this.#string(node.tag);
    this.#number(node.attributes.length);
    for (const [name, value] of node.attributes) {
      this.#string(name);
      this.#string(value);
    }
    this.#number(node.events.length);
    for (const type of node.events) this.#string(type);
    this.#number(node.children.length);
    for (const child of node.children) this.#templateNode(child);
  }

  /** Two numbers, because blocks alone may use up the range of one. */
  #node(id: NodeId): void {
    this.#number(blockOf(id));
    this.#number(slotOf(id));
  }

  #string(value: string): void {
    this.#number(value.length);
    this.#strings.push(value);
  }

  #number(value: number): void {
    if (this.#length === this.#ops.length) {
      const larger = new Int32Array(this.#ops.length * 2);
      larger.set(this.#ops);
      this.#ops = larger;
    }
    this.#ops[this.#length++] = value;
  }
}

/** Replays a batch on `handler`. */
export function readPatches(batch: PatchBatch, handler: PatchHandler): void {
  new PatchReader(batch).replayOn(handler);
}

class PatchReader {
  readonly #ops: Int32Array;
  readonly #text: string;
  #position = 0;
  #textPosition = 0;

  constructor({ ops, text }: PatchBatch) {
    this.#ops = ops;
    this.#text = text;
  }

  replayOn(handler: PatchHandler): void {
    while (this.#position < this.#ops.length) {
      const op = this.#number();
      switch (op) {
        case Op.DefineTemplate:
          handler.defineTemplate(this.#number(), this.#templateNode() as TemplateElement);
          break;
        case Op.DropTemplate:
          handler.dropTemplate(this.#number());
          break;
        case Op.CreateCopy:
          handler.createCopy(this.#node(), this.#number());
          break;
        case Op.CreateText:
          handler.createText(this.#node(), this.#string());
          break;
        case Op.Insert:
          handler.insert(this.#node(), this.#node(), this.#node());
          break;
        case Op.Remove:
          handler.remove(this.#node());
          break;
        case Op.Park:
          handler.park(this.#number(), this.#node());
          break;
        case Op.Restore:
          handler.restore(this.#number());
          break;
        case Op.RemoveAll:
          handler.removeAll(this.#node(), this.#list(() => this.#node()));
          break;
        case Op.KeepSlots:
          handler.keepSlots(this.#node());
          break;
        case Op.SetText:
          handler.setText(this.#node(), this.#string());
          break;
        case Op.SetAttribute:
          handler.setAttribute(this.#node(), this.#string(), this.#string());
          break;
        case Op.RemoveAttribute:
          handler.removeAttribute(this.#node(), this.#string());
          break;
        case Op.SetStringProperty:
          handler.setProperty(this.#node(), this.#string(), this.#string());
          break;
        case Op.SetBooleanProperty:
          handler.setProperty(this.#node(), this.#string(), this.#number() === 1);
          break;
        default:
          throw new Error(`Unknown patch code ${op}`);
      }
    }
  }

  #templateNode(): TemplateNode {
    const kind = this.#number();
    const slotOrNone = this.#number();
    const slot = slotOrNone === NO_SLOT ? null : slotOrNone;
    if (kind === TEXT_NODE) return { slot, text: this.#string() };
    return {
      slot,
      namespace: NAMESPACES[kind] ?? "html",
      tag: this.#string(),
      attributes: this.#list(() => [this.#string(), this.#string()] as const),
      events: this.#list(() => this.#string()),
      children: this.#list(() => this.#templateNode()),
    };
  }

  #list<T>(read: () => T): T[] {
    return Array.from({ length: this.#number() }, read);
  }

  #node(): NodeId {
    return this.#number() * SLOTS + this.#number();
  }

  #string(): string {
    const start = this.#textPosition;
    this.#textPosition = start + this.#number();
    return this.#text.slice(start, this.#textPosition);
  }

  #number(): number {
    const value = this.#ops[this.#position++];
    if (value === undefined) throw new Error("Patch batch ends in the middle of a patch");
    return value;
  }
}
