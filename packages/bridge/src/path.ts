/** The values in a path, by name. */
export type Params = Readonly<Record<string, string | undefined>>;

/** `/tasks/:id` has the values `{ id: string }`, and `/tasks/:id?` has `{ id?: string }`. */
export type ParamsOf<Text extends string> =
  Text extends `${infer Segment}/${infer Rest}` ? ParamOf<Segment> & ParamsOf<Rest> : ParamOf<Text>;

type ParamOf<Segment extends string> =
  Segment extends `:${infer Name}?` ? { readonly [N in Name]?: string }
  : Segment extends `:${infer Name}` ? { readonly [N in Name]: string }
  : {};

type Kind = "literal" | "param" | "optional" | "rest";

interface Segment {
  readonly kind: Kind;
  /** The text of a literal, or the name of a value. */
  readonly text: string;
}

/** Everything else the app does not have. */
const CATCH_ALL = "/*";
/** The harder a segment is to fit, the more it counts. The end of a path fits only one length. */
const WEIGHTS: Readonly<Record<Kind | "end", string>> = { literal: "4", param: "3", end: "2", optional: "1", rest: "0" };

/** The path of a screen, such as `/tasks/:id`, `/tasks/:id?` or `/help/*`. */
export class Path {
  readonly #segments: readonly Segment[];
  /** Of all paths that match, the one with the highest rank fits best. Paths with the same rank and literals are the same. */
  readonly rank: string;

  constructor(readonly text: string) {
    if (!text.startsWith("/")) throw new Error(`The path "${text}" has to start with "/"`);
    this.#segments = split(text).map((segment, index, { length }) => readSegment(text, segment, index === length - 1));
    this.rank = [...this.#segments.map(({ kind }) => WEIGHTS[kind]), WEIGHTS.end].join("");
  }

  /** Whether it is for addresses that no other path matches, such as a page that says "Not found". */
  get isCatchAll(): boolean {
    return this.text === CATCH_ALL;
  }

  /** What it says apart from the names of its values. */
  get shape(): string {
    return this.#segments.map(({ kind, text }) => (kind === "literal" ? `/${text}` : `/:${kind}`)).join("");
  }

  /** The values in `pathname`, or null if it does not match. */
  match(pathname: string): Params | null {
    const parts = split(pathname);
    const params: Record<string, string> = {};
    for (const [index, { kind, text }] of this.#segments.entries()) {
      if (kind === "rest") return params;
      const part = decode(parts[index]);
      if (part === null) return null;
      if (part === undefined) {
        if (kind !== "optional") return null;
      } else if (kind === "literal") {
        if (part !== text) return null;
      } else params[text] = part;
    }
    return parts.length > this.#segments.length ? null : params;
  }
}

export interface Route<F> {
  readonly feature: F;
  readonly path: Path;
}

/** Sorts features that share one place in the page, so that the first match is the best one. */
export function sortRoutes<F extends { readonly name: string; readonly path?: string | undefined }>(features: readonly F[]): readonly Route<F>[] {
  const names = new Map<string, string>();
  const routes = features.map(feature => {
    if (feature.path === undefined) throw new Error(`"${feature.name}" needs a \`route\` to share its place with others`);
    const path = new Path(feature.path);
    const other = names.get(path.shape);
    if (other !== undefined) throw new Error(`"${other}" and "${feature.name}" have the same route. Give one of them an element of its own`);
    names.set(path.shape, feature.name);
    return { feature, path };
  });
  return routes.sort((a, b) => (a.path.rank < b.path.rank ? 1 : a.path.rank > b.path.rank ? -1 : 0));
}

function split(path: string): string[] {
  return path.split("/").filter(segment => segment !== "");
}

function readSegment(path: string, segment: string, isLast: boolean): Segment {
  if (segment === "*" && isLast) return { kind: "rest", text: "" };
  const [, name, optional] = /^:([A-Za-z_]\w*)(\?)?$/.exec(segment) ?? [];
  if (name !== undefined && (optional === undefined || isLast)) return { kind: optional === undefined ? "param" : "optional", text: name };
  if (/[:*?#]/.test(segment)) throw new Error(`The path "${path}" can have ":name" anywhere, and ":name?" or "*" at the end`);
  return { kind: "literal", text: decode(segment) ?? segment };
}

/** Null if it is no valid text. */
function decode(part: string | undefined): string | null | undefined {
  if (part === undefined || !part.includes("%")) return part;
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}
