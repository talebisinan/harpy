import { Copy, type Owner } from "./copy.ts";

type EditedProperty = "value" | "checked";

/** Something in a hidden part that only the page knows. */
export interface Note {
  readonly block: number;
  /** The way from the start of the copy, past the content of other blocks. */
  readonly path: readonly number[];
  readonly tag: string;
  readonly scroll: readonly [left: number, top: number] | null;
  /** What a person entered, and what the field would show without that. */
  readonly edits: readonly { readonly name: EditedProperty; readonly entered: unknown; readonly original: unknown }[];
}

/** The last value that the view wrote into a field, if it wrote any. */
export type FindWritten = (node: Node, property: string) => unknown;

/** Notes down scroll positions and what a person entered, in everything from `start` on. */
export function takeNotes(start: Copy, owner: Owner, findWritten: FindWritten, notes: Note[]): void {
  const visit = (node: Node, block: number, path: readonly number[]): void => {
    if (node instanceof Element) {
      const { scrollLeft, scrollTop } = node;
      const scroll = scrollLeft !== 0 || scrollTop !== 0 ? ([scrollLeft, scrollTop] as const) : null;
      const edits = editsOf(node, findWritten);
      if (scroll !== null || edits.length > 0) notes.push({ block, path, tag: node.localName, scroll, edits });
    }
    let position = 0;
    for (let child = node.firstChild; child !== null; child = child.nextSibling) {
      const copy = Copy.startingAt(child);
      if (copy?.owner === owner) visit(child, copy.block, []);
      else visit(child, block, [...path, position++]);
    }
  };
  visit(start.node, start.block, []);
}

/** Puts back what `notes` say, where the same element has come back. */
export function applyNotes(notes: readonly Note[], owner: Owner, find: (block: number) => Copy | undefined, findWritten: FindWritten): void {
  const found = notes.flatMap(note => {
    const copy = find(note.block);
    const node = copy === undefined ? undefined : follow(copy.node, note.path, owner);
    return node instanceof Element && node.localName === note.tag ? [{ node, note }] : [];
  });
  for (const { node, note } of found) {
    for (const { name, entered, original } of note.edits) {
      // The view may have a newer value by now, which counts more.
      if (originalOf(node, name, findWritten) === original) (node as unknown as Record<string, unknown>)[name] = entered;
    }
  }
  // Afterwards, because text can change how far there is to scroll.
  for (const { node, note: { scroll } } of found) if (scroll !== null) node.scrollTo({ left: scroll[0], top: scroll[1], behavior: "instant" });
}

function follow(start: Node, path: readonly number[], owner: Owner): Node | null {
  let node: Node | null = start;
  for (const position of path) {
    let left = position;
    node = node.firstChild;
    while (node !== null && (Copy.startingAt(node)?.owner === owner || left-- > 0)) node = node.nextSibling;
    if (node === null) return null;
  }
  return node;
}

function editsOf(element: Element, findWritten: FindWritten): Note["edits"] {
  return propertiesOf(element).flatMap(name => {
    const entered = (element as unknown as Record<string, unknown>)[name];
    const original = originalOf(element, name, findWritten);
    return entered === original ? [] : [{ name, entered, original }];
  });
}

function propertiesOf(element: Element): readonly EditedProperty[] {
  if (element instanceof HTMLInputElement) {
    if (element.type === "checkbox" || element.type === "radio") return ["checked"];
    // Only a person can choose a file, and the others have no text.
    return ["file", "submit", "button", "reset", "image", "hidden"].includes(element.type) ? [] : ["value"];
  }
  return element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement ? ["value"] : [];
}

function originalOf(element: Element, name: EditedProperty, findWritten: FindWritten): unknown {
  return findWritten(element, name) ?? defaultOf(element, name);
}

function defaultOf(element: Element, name: EditedProperty): unknown {
  if (element instanceof HTMLSelectElement) {
    const options = Array.from(element.options);
    return (options.find(({ defaultSelected }) => defaultSelected) ?? options[0])?.value;
  }
  const field = element as HTMLInputElement;
  return name === "checked" ? field.defaultChecked : field.defaultValue;
}
