/*
 * A still is a screen as plain data. It is built from DOM nodes and back into
 * them one by one, never through HTML text, so that no text can turn into code.
 */

export interface StillElement {
  readonly tag: string;
  readonly namespace: string;
  readonly attributes: readonly (readonly [name: string, value: string])[];
  readonly children: readonly StillNode[];
}
export type StillNode = string | StillElement;

/** Which element to enter on each level to get from the outermost one to one inside it. */
export type Path = readonly number[];

/** Far more than fits on a screen. The rest arrives with the app. */
const MAX_NODES = 3_000;
const HTML = "http://www.w3.org/1999/xhtml";
/** What makes a still load or play something a second time. */
const LOADING = new Set(["autoplay", "data", "src", "srcdoc"]);
const LOADS = /^(audio|embed|iframe|object|video)$/;

const isCustom = (tag: string): boolean => tag.includes("-");

/** Describes what is inside `container`. Text that a person typed stays out. */
export function describeContent(container: Node): readonly StillNode[] {
  let left = MAX_NODES;
  const describeChildren = (parent: Node): StillNode[] => {
    const nodes: StillNode[] = [];
    for (let node = parent.firstChild; node !== null && left > 0; node = node.nextSibling) {
      left--;
      if (node instanceof Element) nodes.push(describe(node));
      else if (node.nodeType === Node.TEXT_NODE && node.nodeValue !== "") {
        // HTML cannot tell apart texts that follow each other, so they count as one.
        const previous = nodes.at(-1);
        if (typeof previous === "string") nodes[nodes.length - 1] = previous + node.nodeValue;
        else nodes.push(node.nodeValue!);
      }
    }
    return nodes;
  };
  const describe = (element: Element): StillElement => ({
    tag: element.localName,
    namespace: element.namespaceURI ?? HTML,
    attributes: [
      ...Array.from(element.attributes, ({ name, value }) => [name, value] as const)
        .filter(([name]) => !(name === "value" && element instanceof HTMLInputElement)),
      ...choiceOf(element),
    ],
    children: holdsTypedText(element) ? [] : describeChildren(element),
  });
  return describeChildren(container);
}

function holdsTypedText(element: Element): boolean {
  return element instanceof HTMLTextAreaElement || (element as Partial<HTMLElement>).isContentEditable === true;
}

/** Boxes and options keep what is chosen in a property. */
function choiceOf(element: Element): (readonly [string, string])[] {
  const { checked, selected } = element as Partial<HTMLInputElement & HTMLOptionElement>;
  if (checked === true && !element.hasAttribute("checked")) return [["checked", ""]];
  if (selected === true && !element.hasAttribute("selected")) return [["selected", ""]];
  return [];
}

export function buildContent(document: Document, nodes: readonly StillNode[]): Node[] {
  return nodes.map(node => {
    if (typeof node === "string") return document.createTextNode(node);
    const { tag, namespace, attributes, children } = node;
    // A custom element would start to run, and it needs the app for that.
    const element = document.createElementNS(namespace, isCustom(tag) ? "harpy-still" : tag);
    for (const [name, value] of attributes) {
      if (!(LOADS.test(tag) && LOADING.has(name))) element.setAttribute(name, value);
    }
    element.append(...buildContent(document, children));
    return element;
  });
}

/**
 * Whether two stills show the same. Custom elements change the attributes of
 * their parts by themselves, so in there only the elements and texts count.
 */
export function showSame(some: readonly StillNode[], others: readonly StillNode[], areParts = false): boolean {
  return some.length === others.length && some.every((node, index) => {
    const other = others[index]!;
    if (typeof node === "string" || typeof other === "string") return node === other;
    const ignoresAttributes = areParts || isCustom(node.tag);
    return node.tag === other.tag && node.namespace === other.namespace &&
      (ignoresAttributes || haveSameAttributes(node, other)) &&
      showSame(node.children, other.children, ignoresAttributes);
  });
}

function haveSameAttributes({ attributes }: StillElement, { attributes: others }: StillElement): boolean {
  const values = new Map(others);
  return attributes.length === others.length && attributes.every(([name, value]) => values.get(name) === value);
}

export function pathTo(element: Element, container: Element): Path {
  const path: number[] = [];
  for (let at = element; at !== container; at = at.parentElement!) path.unshift(Array.prototype.indexOf.call(at.parentElement!.children, at));
  return path;
}

export function elementAt(path: Path, container: Element): Element | undefined {
  return path.reduce<Element | undefined>((element, index) => element?.children[index], container);
}
