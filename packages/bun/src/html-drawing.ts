import {
  blockOf, NO_NODE, ROOT_NODE, slotOf,
  type NodeId, type PatchHandler, type TemplateElement, type TemplateId, type TemplateNode,
} from "@harpy/protocol";

interface Text {
  text: string;
  parent: Element | null;
}

interface Element {
  readonly tag: string;
  readonly isHtml: boolean;
  readonly attributes: Map<string, string>;
  readonly children: Node[];
  /** The text of a `<textarea>` or the chosen option of a `<select>`. */
  value: string | null;
  parent: Element | null;
}

type Node = Text | Element;

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** Browsers read what is in here as something other than plain content, so it cannot be escaped. The app fills these. */
const RAW = new Set(["iframe", "noembed", "noframes", "noscript", "plaintext", "script", "style", "template", "title", "xmp"]);
const TAG = /^[a-z][\w:.-]*$/i;
const ATTRIBUTE = /^[^\s"'<>/=\p{Cc}]+$/u;

/** Turns patches into HTML text, for a first screen that is there before any script. */
export class HtmlDrawing implements PatchHandler {
  readonly #root = createElement("div", true);
  readonly #templates = new Map<TemplateId, TemplateElement>();
  /** The nodes of each block by slot. */
  readonly #blocks = new Map<number, Node[]>([[blockOf(ROOT_NODE), [this.#root]]]);

  toString(): string {
    return this.#root.children.map(node => write(node, null)).join("");
  }

  defineTemplate(id: TemplateId, root: TemplateElement): void {
    this.#templates.set(id, root);
  }

  dropTemplate(id: TemplateId): void {
    this.#templates.delete(id);
  }

  createCopy(id: NodeId, template: TemplateId): void {
    const slots: Node[] = [];
    const copy = (source: TemplateNode, parent: Element | null): Node => {
      const node = "text" in source ? { text: source.text, parent } : createElement(source.tag, source.namespace === "html", parent);
      if (source.slot !== null) slots[source.slot] = node;
      if ("text" in source || "text" in node) return node;
      for (const [name, value] of source.attributes) node.attributes.set(name, value);
      for (const child of source.children) node.children.push(copy(child, node));
      return node;
    };
    copy(this.#templates.get(template)!, null);
    this.#blocks.set(blockOf(id), slots);
  }

  createText(id: NodeId, text: string): void {
    this.#blocks.set(blockOf(id), [{ text, parent: null }]);
  }

  insert(parent: NodeId, id: NodeId, before: NodeId): void {
    const node = this.#node(id);
    detach(node);
    const outer = this.#element(parent);
    const position = before === NO_NODE ? outer.children.length : outer.children.lastIndexOf(this.#node(before));
    outer.children.splice(position, 0, node);
    node.parent = outer;
  }

  remove(id: NodeId): void {
    detach(this.#node(id));
    this.#blocks.delete(blockOf(id));
  }

  removeAll(parent: NodeId, ids: readonly NodeId[]): void {
    for (const id of ids) this.remove(id);
  }

  park(_kept: number, id: NodeId): void {
    this.remove(id);
  }

  restore(): void {}

  keepSlots(): void {}

  setText(id: NodeId, text: string): void {
    (this.#node(id) as Text).text = text;
  }

  setAttribute(id: NodeId, name: string, value: string): void {
    this.#element(id).attributes.set(name, value);
  }

  removeAttribute(id: NodeId, name: string): void {
    this.#element(id).attributes.delete(name);
  }

  setProperty(id: NodeId, name: string, value: string | boolean): void {
    const element = this.#element(id);
    if (name === "value" && typeof value === "string") {
      if (element.tag === "textarea" || element.tag === "select") element.value = value;
      else element.attributes.set(name, value);
    } else if (name === "checked" || name === "selected" || name === "muted") {
      if (value === true) element.attributes.set(name, "");
      else element.attributes.delete(name);
    }
    // Other properties belong to custom elements, which need their code anyway.
  }

  #node(id: NodeId): Node {
    return this.#blocks.get(blockOf(id))![slotOf(id)]!;
  }

  #element(id: NodeId): Element {
    return this.#node(id) as Element;
  }
}

function createElement(tag: string, isHtml: boolean, parent: Element | null = null): Element {
  return { tag, isHtml, attributes: new Map(), children: [], value: null, parent };
}

function detach(node: Node): void {
  const siblings = node.parent?.children;
  siblings?.splice(siblings.lastIndexOf(node), 1);
  node.parent = null;
}

/** `chosen` is the value of the `<select>` around it, if there is one. */
function write(node: Node, chosen: string | null): string {
  if ("text" in node) return escapeText(node.text);
  const { tag, isHtml, attributes, children, value } = node;
  if (!TAG.test(tag)) return "";
  const isChosen = tag === "option" && chosen !== null && (attributes.get("value") ?? textIn(node)) === chosen;
  const all = isChosen ? new Map(attributes).set("selected", "") : attributes;
  const start = `<${tag}${Array.from(all, ([name, text]) => writeAttribute(name, text)).join("")}>`;
  if (isHtml && VOID.has(tag)) return start;
  // The parser drops a line break at the start, so there has to be one that it can drop.
  if (tag === "textarea") return `${start}\n${escapeText(value ?? textIn(node))}</${tag}>`;
  const content = RAW.has(tag.toLowerCase()) ? "" : children.map(child => write(child, tag === "select" ? value : chosen)).join("");
  return `${start}${tag === "pre" ? "\n" : ""}${content}</${tag}>`;
}

function writeAttribute(name: string, value: string): string {
  return ATTRIBUTE.test(name) ? ` ${name}="${value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"` : "";
}

function escapeText(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function textIn(node: Node): string {
  return "text" in node ? node.text : node.children.map(textIn).join("");
}
