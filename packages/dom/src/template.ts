import { Copy, type Owner } from "./copy.ts";
import { isShared } from "./listeners.ts";
import type { Namespace, TemplateElement, TemplateNode } from "@harpy/protocol";

const NAMESPACE_URIS: Record<Namespace, string> = {
  html: "http://www.w3.org/1999/xhtml",
  svg: "http://www.w3.org/2000/svg",
  mathml: "http://www.w3.org/1998/Math/MathML",
};

/** Custom elements run code and media starts to play as soon as it exists, so there must be no spare one to copy from. */
const ACTIVE = /-|^(audio|embed|object|video)$/;

/** How to get from the outermost node to a slot: which child to enter on each level. */
type Path = readonly number[];

/** A text of the model that was written for a copy, and for which one. 0 means that it is empty again. */
interface ModelText {
  readonly slot: number;
  readonly node: Text;
  copy: number;
}

/** Produces copies of one piece of UI. Cloning a finished one is much faster than building each anew. */
export class Template {
  /** The slots that pass on events, by event type. */
  readonly events: ReadonlyMap<string, readonly number[]>;
  /** All attributes that are the same in every copy. */
  readonly attributeNames: ReadonlySet<string>;
  /** Whether each copy needs listeners of its own, for events that do not reach the container. */
  readonly needsListeners: boolean;
  /** Whether it has elements that may change their own content, as custom elements do. */
  readonly isActive: boolean;
  readonly #document: Document;
  readonly #root: TemplateElement;
  readonly #paths: readonly Path[];
  #copies = 0;
  #model: Node | null = null;
  /** The latest copy, as long as it has no node of its own. */
  #waiting: Copy | null = null;
  readonly #texts: ModelText[] = [];

  constructor(document: Document, root: TemplateElement) {
    this.#document = document;
    this.#root = root;
    const paths: Path[] = [];
    const events = new Map<string, number[]>();
    const attributeNames = new Set<string>();
    let isActive = false;
    const visit = (node: TemplateNode, path: Path): void => {
      if (node.slot !== null) paths[node.slot] = path;
      if ("text" in node) return;
      if (ACTIVE.test(node.tag)) isActive = true;
      for (const [name] of node.attributes) attributeNames.add(name);
      for (const type of node.events) events.set(type, [...(events.get(type) ?? []), node.slot!]);
      node.children.forEach((child, index) => visit(child, [...path, index]));
    };
    visit(root, []);
    this.#paths = paths;
    this.events = events;
    this.attributeNames = attributeNames;
    this.needsListeners = ![...events.keys()].every(isShared);
    this.isActive = isActive;
  }

  createCopy(owner: Owner, block: number): Copy {
    // The one before has to be cloned before the model is written for this one.
    this.#waiting?.clone();
    // Much UI is shown once, and then a model would be wasted work.
    if (this.#copies++ === 0 || this.isActive) return new Copy(owner, block, this.#build(this.#root), this);
    return (this.#waiting = new Copy(owner, block, null, this));
  }

  /** Writes a text for the latest copy into the model, which saves finding it in the clone. */
  writeModel(slot: number, text: string): void {
    let written: ModelText | undefined;
    for (let i = 0; i < this.#texts.length && written === undefined; i++) {
      if (this.#texts[i]!.slot === slot) written = this.#texts[i];
    }
    if (written === undefined) {
      const node = this.findSlot((this.#model ??= this.#build(this.#root)), slot) as Text;
      this.#texts.push((written = { slot, node, copy: 0 }));
    }
    written.node.data = text;
    written.copy = this.#copies;
  }

  /** The node of the latest copy. */
  cloneModel(): Node {
    this.#waiting = null;
    const model = (this.#model ??= this.#build(this.#root));
    for (let i = 0; i < this.#texts.length; i++) {
      const written = this.#texts[i]!;
      if (written.copy === 0 || written.copy === this.#copies) continue;
      // Left over from a copy before. This one was given no text here.
      written.node.data = "";
      written.copy = 0;
    }
    return model.cloneNode(true);
  }

  /** Finds a slot in a copy to which nothing was added yet. */
  findSlot(copy: Node, slot: number): Node {
    let node = copy;
    const path = this.#paths[slot]!;
    for (let level = 0; level < path.length; level++) {
      node = node.firstChild!;
      for (let i = path[level]!; i > 0; i--) node = node.nextSibling!;
    }
    return node;
  }

  findAllSlots(copy: Node): Node[] {
    return this.#paths.map((_, slot) => this.findSlot(copy, slot));
  }

  #build(node: TemplateNode): Node {
    if ("text" in node) return this.#document.createTextNode(node.text);
    const element = this.#document.createElementNS(NAMESPACE_URIS[node.namespace], node.tag);
    for (const [name, value] of node.attributes) element.setAttribute(name, value);
    for (const child of node.children) element.appendChild(this.#build(child));
    return element;
  }
}
