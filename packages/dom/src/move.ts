type Movable = Node & { moveBefore?(node: Node, before: Node | null): void };

/** Puts `node` somewhere else on the page without losing the focus in it, and more where the browser can. */
export function moveNode(parent: Movable, node: Node, before: Node | null): void {
  // Keeps the focus, running animations, iframes and text that is being composed.
  if (parent.moveBefore !== undefined && parent.isConnected && node.isConnected) return parent.moveBefore(node, before);
  const { activeElement } = node.ownerDocument!;
  const hadFocus = activeElement !== null && node.contains(activeElement);
  parent.insertBefore(node, before);
  if (hadFocus) (activeElement as HTMLElement).focus({ preventScroll: true });
}
