/** Text that is being put together, as when typing Chinese, Japanese or Korean, and what to write once it is done. */
const composing = new WeakMap<Node, Map<string, () => void>>();
const prepared = new WeakSet<Document>();

/** Notices from now on when somebody composes text in `document`. */
export function watchComposition(document: Document): void {
  if (prepared.has(document)) return;
  prepared.add(document);
  document.addEventListener("compositionstart", ({ target }) => void composing.set(target as Node, new Map()), true);
  document.addEventListener("compositionend", ({ target }) => {
    const writes = composing.get(target as Node);
    composing.delete(target as Node);
    // Some browsers report the finished text only after this event, and a write must not get ahead of it.
    if (writes !== undefined && writes.size > 0) setTimeout(() => writes.forEach(write => write()));
  }, true);
}

/** Runs `write` after the text in `node` is finished, if there is any. Returns whether it has to wait. */
export function waitsForComposition(node: Node, property: string, write: () => void): boolean {
  const writes = composing.get(node);
  // Only the latest value matters.
  writes?.set(property, write);
  return writes !== undefined;
}
