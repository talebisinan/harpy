import { NEAR_SCREEN, nodeIn, type NodeId } from "@harpy/protocol";
import { Copy, type Owner } from "./copy.ts";
import { watchNearScreen } from "./near-screen.ts";
import type { Template } from "./template.ts";

/** Events that reach the container on their own, so that one listener there serves every row. */
const SHARED = new Set([
  "auxclick", "beforeinput", "change", "click", "contextmenu", "dblclick", "focusin", "focusout", "input",
  "keydown", "keyup", "mousedown", "mouseup", "pointerdown", "pointerup", "submit",
]);

export function isShared(type: string): boolean {
  return SHARED.has(type);
}

/** The types each container listens to. Kept per container, because views come and go in the same one. */
const listenedTo = new WeakMap<Element, Set<string>>();

/** Makes sure that `container` hears the shared events of a template. */
export function shareListeners(container: Element, template: Template): void {
  let types = listenedTo.get(container);
  if (types === undefined) listenedTo.set(container, (types = new Set()));
  for (const type of template.events.keys()) {
    if (!isShared(type) || types.has(type)) continue;
    types.add(type);
    // On the way in, because other code on the page may stop an event on its way out, as components do for their parts.
    container.addEventListener(type, passToReceivers, { capture: true });
  }
}

/** Listens directly for the events that do not reach the container. */
export function addOwnListeners(copy: Copy, template: Template): void {
  for (const [type, slots] of template.events) {
    if (isShared(type)) continue;
    for (const slot of slots) {
      const node = copy.nodeAt(slot);
      if (type === NEAR_SCREEN) watchNearScreen(node as Element, copy.owner, nodeIn(copy.block, slot));
      else node.addEventListener(type, event => copy.owner.passOn(nodeIn(copy.block, slot), node, event));
    }
  }
}

interface Receiver {
  readonly owner: Owner;
  readonly id: NodeId;
  readonly node: Node;
}

function passToReceivers(event: Event): void {
  if (isHeardFurtherOut(event.currentTarget as Element, event.type)) return;
  // Found before the first is passed on, because handling it can change the page.
  for (const { owner, id, node } of findReceivers(event)) owner.passOn(id, node, event);
}

/** Whether this view is inside another one that hears `type`. That one is reached first and serves both, in the right order. */
function isHeardFurtherOut(container: Element, type: string): boolean {
  for (let node = container.parentNode; node !== null; node = node.parentNode) {
    if (listenedTo.get(node as Element)?.has(type)) return true;
  }
  return false;
}

/** The listening nodes of all views from the target outwards. */
function findReceivers(event: Event): Receiver[] {
  const receivers: Receiver[] = [];
  let passed: Node[] = [];
  for (let node = event.target as Node | null; node !== null; node = node.parentNode) {
    if (!ignores(node, event)) passed.push(node);
    const copy = Copy.startingAt(node);
    // A text node has no template, and so no listeners of its own.
    if (copy === undefined || copy.template === null) continue;
    const slots = copy.template.events.get(event.type) ?? [];
    for (const each of passed) {
      const slot = slots.find(slot => copy.nodeAt(slot) === each);
      if (slot !== undefined) receivers.push({ owner: copy.owner, id: nodeIn(copy.block, slot), node: each });
    }
    passed = [];
  }
  return receivers;
}

/** Disabled controls do not react to the mouse, even when the click lands on an icon inside them. */
function ignores(node: Node, event: Event): boolean {
  return event instanceof MouseEvent && (node as Partial<HTMLButtonElement>).disabled === true;
}
