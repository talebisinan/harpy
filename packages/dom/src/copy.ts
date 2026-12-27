import type { EventSnapshot, NodeId } from "@harpy/protocol";
import type { Template } from "./template.ts";

const COPY = Symbol("harpy copy");

/** The view that a copy belongs to. */
export interface Owner {
  readonly container: Element;
  passOn(id: NodeId, node: Node, event: Event): void;
  dispatch(id: NodeId, event: EventSnapshot): void;
}

/** One block of ids in the page: a copy of a template, or a single text node. */
export class Copy {
  /** Whether other blocks were placed inside, which then have to go with it. */
  hasContent = false;
  #node: Node | null;
  #slots: readonly Node[] | null = null;
  #keepsSlots = false;

  /** Without a `node`, the template's model is cloned as late as possible, so that texts can go into it first. */
  constructor(
    readonly owner: Owner,
    readonly block: number,
    node: Node | null,
    readonly template: Template | null,
  ) {
    this.#node = node;
    if (node !== null) this.#mark(node);
  }

  get node(): Node {
    return this.#node ?? this.clone();
  }

  /** Makes the node of a copy that has none yet. */
  clone(): Node {
    const node = (this.#node = this.template!.cloneModel());
    this.#mark(node);
    if (this.#keepsSlots) this.#slots = this.template!.findAllSlots(node);
    return node;
  }

  #mark(node: Node): void {
    // The container itself belongs to the page, or to another view.
    if (node !== this.owner.container) (node as { [COPY]?: Copy })[COPY] = this;
  }

  setText(slot: number, text: string): void {
    if (this.#node === null) this.template!.writeModel(slot, text);
    else (this.nodeAt(slot) as Text).data = text;
  }

  /** The copy that starts at `node`, if there is one. */
  static startingAt(node: Node): Copy | undefined {
    return (node as { [COPY]?: Copy })[COPY];
  }

  nodeAt(slot: number): Node {
    if (slot === 0) return this.node;
    // Looked up when needed, because most slots are written once or never.
    return this.#slots?.[slot] ?? this.template!.findSlot(this.node, slot);
  }

  /** Remembers where the slots are, before other nodes appear between them. */
  keepSlots(): void {
    this.#keepsSlots = true;
    if (this.#node !== null) this.#slots ??= this.template!.findAllSlots(this.#node);
  }
}
