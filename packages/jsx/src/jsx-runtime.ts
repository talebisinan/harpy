import type { SubmitSnapshot } from "@harpy/protocol";
import type { Child, Component, EventHandler, JsxNode, MaybeLive } from "./nodes.ts";

type Props = Record<string, unknown>;

/** JSX compilers pass `key` on its own. Here it is a prop like any other. */
function create(type: string | Component<any>, givenProps: Props, key: unknown, manyChildren: boolean): JsxNode {
  const props = key === undefined ? givenProps : { ...givenProps, key };
  if (typeof type === "string") return { kind: "element", tag: type, props, manyChildren };
  return { kind: "component", component: type, props };
}

/** An element with one child, or none. */
export function jsx(type: string | Component<any>, props: Props, key?: unknown): JsxNode {
  return create(type, props, key, false);
}

/** An element whose children are written out one by one. */
export function jsxs(type: string | Component<any>, props: Props, key?: unknown): JsxNode {
  return create(type, props, key, true);
}

export function jsxDEV(type: string | Component<any>, props: Props, key: unknown, manyChildren: boolean): JsxNode {
  return create(type, props, key, manyChildren);
}

export const Fragment: Component<{ children?: Child }> = ({ children }) => children;

type Attribute = MaybeLive<string | number | boolean | null | undefined>;
export type StyleValue = string | Readonly<Record<string, string | number | null | undefined>>;

interface CommonProps {
  children?: Child;
  class?: MaybeLive<string | null | undefined>;
  style?: MaybeLive<StyleValue | null | undefined>;
  value?: MaybeLive<string | number>;
  checked?: MaybeLive<boolean>;
  /** Keeps the browser on the page. */
  onSubmit?: (event: SubmitSnapshot) => void;
  [event: `on${Capitalize<string>}`]: EventHandler | undefined;
  [property: `prop:${string}`]: MaybeLive<string | boolean | undefined>;
  /**
   * Stops what the browser does by itself, such as `preventdefault:dragover`. For
   * key events, a list of keys such as "Enter" or "ArrowUp ArrowDown" limits it to these.
   */
  [prevented: `preventdefault:${string}`]: MaybeLive<string | boolean | undefined>;
  [data: `data-${string}`]: Attribute;
  [aria: `aria-${string}`]: Attribute;
}

type AttributeName =
  | "id" | "title" | "role" | "tabindex" | "hidden" | "lang" | "dir" | "draggable"
  | "href" | "target" | "rel" | "src" | "alt" | "width" | "height" | "loading"
  | "type" | "name" | "for" | "placeholder" | "disabled" | "readonly" | "required"
  | "autocomplete" | "autofocus" | "min" | "max" | "step" | "pattern" | "maxlength"
  | "multiple" | "selected" | "rows" | "cols" | "colspan" | "rowspan" | "action" | "method"
  | "viewBox" | "d" | "fill" | "stroke" | "stroke-width" | "x" | "y" | "x1" | "x2" | "y1" | "y2"
  | "cx" | "cy" | "r" | "rx" | "ry" | "points" | "transform"
  | "opacity" | "fill-opacity" | "fill-rule" | "stroke-opacity" | "stroke-linecap" | "stroke-linejoin" | "stroke-dasharray"
  | "stroke-dashoffset" | "clip-path" | "mask" | "offset" | "stop-color" | "stop-opacity" | "text-anchor" | "dominant-baseline"
  | "dx" | "dy" | "preserveAspectRatio";

type ElementProps = CommonProps & { [Name in AttributeName]?: Attribute };

export namespace JSX {
  export type Element = JsxNode;
  export type ElementType = string | Component<any>;
  export interface ElementChildrenAttribute {
    children: {};
  }
  export type IntrinsicElements = {
    [Tag in keyof HTMLElementTagNameMap | keyof SVGElementTagNameMap]: ElementProps;
  };
}
