import type { NodeId, PatchHandler } from "@harpy/protocol";
import type { StyleValue } from "./jsx-runtime.ts";

/** State the user can change, which attributes only initialise. */
const PROPERTIES = new Set(["value", "checked", "selected", "indeterminate", "muted"]);
/** Sets a property of any name, for custom elements. */
const PROPERTY_PREFIX = "prop:";

export function isProperty(name: string): boolean {
  return PROPERTIES.has(name) || name.startsWith(PROPERTY_PREFIX);
}

export function writeAttribute(patches: PatchHandler, id: NodeId, name: string, value: unknown): void {
  const property = name.startsWith(PROPERTY_PREFIX) ? name.slice(PROPERTY_PREFIX.length) : name;
  if (property !== name || PROPERTIES.has(name)) {
    patches.setProperty(id, property, typeof value === "boolean" ? value : String(value ?? ""));
    return;
  }
  const text = attributeText(name, value);
  if (text === null) patches.removeAttribute(id, name);
  else patches.setAttribute(id, name, text);
}

/** How a value is written in an attribute, or null when the attribute is left out. */
export function attributeText(name: string, value: unknown): string | null {
  if (name === "style") return styleText(value as StyleValue | null | undefined);
  if (value === null || value === undefined) return null;
  // For aria-* and data-*, "false" is a meaningful value and not the same as absent.
  if (typeof value === "boolean" && !/^(aria|data)-/.test(name)) return value ? "" : null;
  return String(value);
}

function styleText(style: StyleValue | null | undefined): string | null {
  if (style === null || style === undefined) return null;
  if (typeof style === "string") return style;
  return Object.entries(style)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([name, value]) => `${kebabCase(name)}: ${value}`)
    .join("; ");
}

function kebabCase(name: string): string {
  return name.startsWith("--") ? name : name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
}
