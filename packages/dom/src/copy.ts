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
  #slots: readonly Node[] | null = null;

  constructor(
    readonly owner: Owner,
    readonly block: number,
    readonly node: Node,
    readonly template: Template | null,
  ) {
    // The container itself belongs to the page, or to another view.
    if (node !== owner.container) (node as { [COPY]?: Copy })[COPY] = this;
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
    this.#slots ??= this.template!.findAllSlots(this.node);
  }
}
