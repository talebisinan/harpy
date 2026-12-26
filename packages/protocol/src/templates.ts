export type Namespace = "html" | "svg" | "mathml";
export const NAMESPACES: readonly Namespace[] = ["html", "svg", "mathml"];

/**
 * The fixed part of a piece of UI, described once and copied for every use.
 * Nodes that patches or events refer to have a slot, counted per template. The
 * outermost element always has slot 0.
 */
export type TemplateNode = TemplateElement | TemplateText;

export interface TemplateElement {
  readonly tag: string;
  readonly namespace: Namespace;
  readonly slot: number | null;
  readonly attributes: readonly (readonly [name: string, value: string])[];
  /** Event types that are passed on from this element. */
  readonly events: readonly string[];
  readonly children: readonly TemplateNode[];
}

export interface TemplateText {
  readonly text: string;
  readonly slot: number | null;
}
