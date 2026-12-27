import type { NodeId } from "@harpy/protocol";

/** Sibling nodes that belong together. A region's nodes may change later. */
export type Span = NodeId | Region;

export interface Region {
  readonly spans: readonly Span[];
}

/** The ids of all nodes in `spans`, in document order. */
export function nodesIn(spans: readonly Span[], found: NodeId[] = []): NodeId[] {
  for (let i = 0; i < spans.length; i++) {
    const span = spans[i]!;
    if (typeof span === "number") found.push(span);
    else nodesIn(span.spans, found);
  }
  return found;
}

export function firstNode(spans: readonly Span[]): NodeId | undefined {
  for (const span of spans) {
    const first = typeof span === "number" ? span : firstNode(span.spans);
    if (first !== undefined) return first;
  }
  return undefined;
}
