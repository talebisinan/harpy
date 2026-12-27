/**
 * Writes the reference that agents and people read to use and style the
 * components: `llms.txt` as the way in and one short file per component.
 * Run it again after changing a definition or updating Zag.js.
 */
import { readFileSync } from "node:fs";
import { getAccessibilityDoc, getApiDoc, getCssVarDoc, getDataAttrDoc } from "@zag-js/docs";
import { capitalize, kebabCase, type Definition, type PartDefinition } from "../src/definition.ts";
import { definitions } from "../src/definitions.ts";
import { ANY_OTHER, type OptionDefinition } from "../src/element.ts";
import { elementGroups, type ElementGroup } from "../src/elements.ts";
import { ADDED_ATTRIBUTES, ADDED_OPTIONS, COMMON_OPTIONS, DOCUMENTED_AS, LOOKS, WIRING } from "./additions.ts";

const root = new URL("..", import.meta.url).pathname;

type Texts = Record<string, string>;
type Described = Record<string, { type: string; description: string; defaultValue?: string | null }>;

export interface PartReference {
  readonly name: string;
  /** Whether the page adds it, so that it can only be styled. */
  readonly isGenerated: boolean;
  readonly element: string;
  readonly selector: string;
  readonly props: readonly string[];
  readonly attributes: Texts;
  readonly variables: Texts;
}

export interface ComponentReference {
  readonly name: string;
  readonly scope: string;
  readonly summary: string;
  readonly parts: readonly PartReference[];
  readonly props: Described;
  readonly keyboard: readonly { keys: readonly string[]; description: string }[];
}

const fileName = (name: string) => kebabCase(name.charAt(0).toLowerCase() + name.slice(1));
const componentName = (scope: string) => scope.split("-").map(capitalize).join("");

/** Zag.js throws for components without documentation of some kind. */
function lookUp<Key extends string, T>(get: (key: Key) => T, scope: string): T | undefined {
  try {
    return get(scope as Key);
  } catch {
    return undefined;
  }
}

const withoutTags = (text: string) => text.replace(/<[^>]+>/g, "").trim().replace(/\s*\n\s*/g, " ");

/** Spells out what a handler receives, because the name of a type from Zag.js helps nobody who only reads this. */
function readDetails(scope: string): (type: string) => string {
  let source: string;
  try {
    source = readFileSync(`${root}/node_modules/@zag-js/${scope}/dist/${scope}.types.d.mts`, "utf8");
  } catch {
    return type => type;
  }
  const shapes = new Map([...source.matchAll(/export interface (\w+Details)(?:<[^{]*>)?(?: extends \w+)? \{([\s\S]*?)\n\}/g)]
    .map(([, name, body]) => [name!, `{ ${body!.replace(/\/\*[\s\S]*?\*\//g, "").trim().replace(/;?\s*\n\s*/g, "; ").replace(/;$/, "")} }`]));
  return type => type.replace(/\b(\w+Details)(<[^>]*>)?/g, (whole, name: string) => shapes.get(name) ?? whole)
    .replace(/\bT\b/g, "{ value: string; label: string; disabled: boolean }");
}

export function describe(definition: Definition): ComponentReference {
  const { scope, summary, parts, generated = {}, state, options, events } = definition;
  const attributesOf: Record<string, Texts> = lookUp(getDataAttrDoc, scope) ?? {};
  const variablesOf: Record<string, Texts> = lookUp(getCssVarDoc, scope) ?? {};
  const context = { ...COMMON_OPTIONS, ...(lookUp(getApiDoc, scope)?.context as Described | undefined), ...ADDED_OPTIONS[scope] };
  const spellOut = readDetails(scope);
  const names = [...Object.keys(state), ...(options as string[]), ...Object.values(state), ...(events as string[])] as string[];

  return {
    name: componentName(scope),
    scope,
    summary,
    parts: [
      ...Object.entries(parts),
      ...Object.entries(generated).map(([name, tag]): [string, PartDefinition] => [name, { tag, item: [] }]),
    ].map(([name, { tag, item, events: partEvents = [] }]) => {
      const entries = DOCUMENTED_AS[scope]?.[name] ?? [capitalize(name)];
      const documented = { ...Object.assign({}, ...entries.map(entry => attributesOf[entry])) as Texts, ...ADDED_ATTRIBUTES[scope]?.[name] };
      return {
        name: capitalize(name),
        isGenerated: name in generated,
        element: tag,
        selector: `[data-scope="${scope}"][data-part="${kebabCase(name)}"]`,
        props: [...item, ...partEvents.map(event => `${event}?`)],
        attributes: Object.fromEntries(Object.entries(documented)
          .filter(([attribute]) => !WIRING.has(attribute))
          .map(([attribute, text]) => [attribute, attribute === "data-view" ? '"day" | "month" | "year"' : text])),
        variables: variablesOf[capitalize(name)] ?? {},
      };
    }),
    props: Object.fromEntries(names.map(name => {
      const known = context[name];
      if (known === undefined) throw new Error(`Nothing describes ${scope}.${name}. Add it to additions.ts`);
      return [name, { ...known, type: spellOut(known.type), description: withoutTags(known.description) }];
    })),
    keyboard: lookUp(getAccessibilityDoc, scope)?.keyboard.map(({ keys, description }) => ({ keys, description: withoutTags(description) })) ?? [],
  };
}

const list = (texts: Texts, separator: string) =>
  Object.entries(texts).map(([name, text]) => (text === "" ? `\`${name}\`` : `\`${name}\` ${separator} ${text.replaceAll("|", "or")}`));

/** Further examples, which show a variant or how components combine. */
const MORE_EXAMPLES: Record<string, readonly string[]> = {
  card: ["card-scroll"],
  dialog: ["alert-dialog", "composition"],
  field: ["field-controls"],
  layout: ["layout-details"],
  menu: ["context-menu"],
  "number-input": ["number-input-row"],
  "radio-group": ["radio-group-cards"],
  switch: ["switch-row"],
  "toggle-group": ["toggle-group-chips", "toggle-group-several"],
};

const asCode = (example: string) => `\`\`\`tsx\n${example.trim()}\n\`\`\``;

const examplesOf = (name: string) => Promise.all(
  [name, ...(MORE_EXAMPLES[name] ?? [])].map(async file => asCode(await Bun.file(`${root}/examples/${file}.tsx`).text())),
);

const describeOption = (values: OptionDefinition) =>
  typeof values === "string" ? `\`${values}\`` : values.map(value => (value === ANY_OTHER ? "or one of your own" : `\`${value}\``)).join(", ");

async function elementPage({ name, summary, parts }: ElementGroup): Promise<string> {
  return [
    `# ${name}`,
    summary,
    "A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.",
    "## Example",
    ...await examplesOf(fileName(name)),
    "## Parts",
    ...Object.entries(parts).map(([part, { name: ui, tag, summary: partSummary, options }]) => [
      `### ${part === "" ? name : `${name}.${part}`}`,
      `\`[data-ui="${ui}"]\`, a \`<${tag}>\`. ${part === "" ? "" : partSummary}`.trim(),
      ...Object.entries(options).map(([option, values]) =>
        `- \`${option}\`: ${describeOption(values)}. In CSS: \`${values === "number" ? "--" : "data-"}${option}\``),
    ].join("\n")),
  ].join("\n\n") + "\n";
}

async function page(reference: ComponentReference): Promise<string> {
  const { name, scope, summary, parts, props, keyboard } = reference;
  return [
    `# ${name}`,
    summary,
    `Page code: \`@harpy/ui/page/${scope}\``,
    "## Example",
    ...await examplesOf(scope),
    ...(scope in LOOKS ? ["## With the default style", list(LOOKS[scope]!, ":").map(line => `- ${line}`).join("\n")] : []),
    "## Parts to style",
    ...parts.map(({ name: part, isGenerated, element, selector, props: itemProps, attributes, variables }) => [
      isGenerated ? `### ${part}, added by the page` : `### ${name}.${part}`,
      `\`${selector}\`, a \`<${element}>\`${itemProps.length === 0 ? "" : `. Props: ${itemProps.map(prop => `\`${prop}\``).join(", ")}`}`,
      ...[...list(attributes, "="), ...list(variables, ":")].map(line => `- ${line}`),
    ].join("\n")),
    `## Props of ${name}.Root`,
    Object.entries(props).map(([prop, { type, description, defaultValue }]) =>
      `- \`${prop}\` (\`${type.replaceAll(" | undefined", "").replace(/\s+/g, " ")}\`${defaultValue ? `, default ${defaultValue}` : ""}): ${description}`).join("\n"),
    ...(keyboard.length === 0 ? [] : [
      "## Keyboard, built in",
      keyboard.map(({ keys, description }) => `- ${keys.join(", ")}: ${description}`).join("\n"),
    ]),
  ].join("\n\n") + "\n";
}

const references = definitions.filter(({ scope }) => scope !== "toast-region").map(definition => describe(definition as Definition));
const guide = await Bun.file(`${root}/scripts/guide.md`).text();
const elements = elementGroups.map(({ name, summary }) => `- [${name}](reference/${fileName(name)}.md): ${summary}`).join("\n");
const index = references.map(({ name, scope, summary }) => `- [${name}](reference/${scope}.md): ${summary}`).join("\n");
await Bun.write(`${root}/llms.txt`, guide.replace("{{components}}", index).replace("{{elements}}", elements));
await Promise.all(references.map(async reference => Bun.write(`${root}/reference/${reference.scope}.md`, await page(reference))));
await Promise.all(elementGroups.map(async group => Bun.write(`${root}/reference/${fileName(group.name)}.md`, await elementPage(group))));
await Bun.write(`${root}/reference/index.json`, `${JSON.stringify(references, null, 2)}\n`);
