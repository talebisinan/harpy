const PREFIX = "preventdefault:";

/** The event types whose default each container already watches for. */
const watchedTypes = new WeakMap<Element, Set<string>>();

/**
 * Makes `preventdefault:<type>` work inside `container`. The page decides this by
 * itself, because a handler elsewhere answers after the browser has already acted.
 */
export function watchDefault(container: Element, attribute: string): void {
  if (!attribute.startsWith(PREFIX)) return;
  const type = attribute.slice(PREFIX.length);
  let types = watchedTypes.get(container);
  if (types === undefined) watchedTypes.set(container, (types = new Set()));
  if (types.has(type)) return;
  types.add(type);
  container.addEventListener(type, preventDefault, { capture: true, passive: false });
}

function preventDefault(event: Event): void {
  const container = event.currentTarget;
  for (let node = event.target as Node | null; node !== null && node !== container; node = node.parentNode) {
    const keys = node instanceof Element ? node.getAttribute(PREFIX + event.type) : null;
    if (keys !== null && (keys === "" || isPlainKey(event, keys.split(" ")))) return event.preventDefault();
  }
}

/** Whether one of `keys` was pressed on its own. Shift and Enter, for one, still starts a new line. */
function isPlainKey(event: Event, keys: readonly string[]): boolean {
  return (
    event instanceof KeyboardEvent && keys.includes(event.key) && !event.isComposing &&
    !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
  );
}
