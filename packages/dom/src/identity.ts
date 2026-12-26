/** How to recognize an element on a screen on which other things changed. */
export interface Identity {
  readonly selector: string;
  /** Links to the same address do the same, but text belongs into one certain field. */
  readonly isUnique: boolean;
}

const NAMES = ["id", "name", "aria-label", "placeholder"] as const;

/**
 * Links and fields can say what they are, whatever is around them. A button cannot: behind the same "Delete",
 * there could be another item by now.
 */
export function identify(element: Element, container: Element): Identity | null {
  const link = element.closest("a[href]");
  if (link !== null && container.contains(link)) return { selector: attributeSelector(link, ["href"]), isUnique: false };
  if (!element.matches("textarea, input:not([type=checkbox], [type=radio], [type=button], [type=submit])")) return null;
  const selector = attributeSelector(element, NAMES);
  return selector !== element.localName && isUnique(selector, container) ? { selector, isUnique: true } : null;
}

export function findSame(identity: Identity | null, container: Element): Element | undefined {
  if (identity === null || (identity.isUnique && !isUnique(identity.selector, container))) return undefined;
  return container.querySelector(identity.selector) ?? undefined;
}

function attributeSelector(element: Element, names: readonly string[]): string {
  const attributes = names.filter(name => element.hasAttribute(name)).map(name => `[${name}="${CSS.escape(element.getAttribute(name)!)}"]`);
  return element.localName + attributes.join("");
}

function isUnique(selector: string, container: Element): boolean {
  return container.querySelectorAll(selector).length === 1;
}
