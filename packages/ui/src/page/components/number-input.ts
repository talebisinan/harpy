import { connect as connectMachine, machine as zagMachine } from "@zag-js/number-input";
import { numberInput as definition } from "../../definitions.ts";
import type { Api, BehaviorHost, ItemProps, PartContext, Props } from "../behavior.ts";
import { sentField, writeUnseen } from "../form.ts";
import { defineHost } from "../host.ts";

interface Writing {
  readonly locale?: string;
  readonly formatOptions?: Intl.NumberFormatOptions;
  readonly valueFormat?: "text" | "number";
}

/** What programs write, always with a dot. */
const PLAIN = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;

const patterns = new Map<string, { readonly pattern: RegExp; readonly group: RegExp; readonly decimal: string }>();

/** How people who speak `locale` write a number, such as 1.234,5 in German. */
function patternFor(locale: string) {
  const known = patterns.get(locale);
  if (known !== undefined) return known;
  const parts = new Intl.NumberFormat(locale).formatToParts(-1234567.5);
  const sign = (type: string) => (parts.find(part => part.type === type)?.value ?? "").replace(/[^\s]/g, "\\$&").replace(/\s/g, "\\s");
  const [group, decimal] = [sign("group"), sign("decimal")];
  const whole = group === "" ? "\\d+" : `(?:\\d{1,3}(?:${group}\\d{2,3})*${group}\\d{3}|\\d+)`;
  const made = {
    pattern: new RegExp(`^[-+]?(?:${whole}(?:${decimal}\\d*)?|${decimal}\\d+)$`),
    group: new RegExp(group === "" ? "(?!)" : group, "g"),
    decimal: parts.find(({ type }) => type === "decimal")?.value ?? ".",
  };
  patterns.set(locale, made);
  return made;
}

const isWrittenIn = (locale: string, text: string): boolean => patternFor(locale).pattern.test(text);

/** The number that a text means, or NaN. */
function read(text: string, { locale = "en-US", formatOptions }: Writing): number {
  if (formatOptions !== undefined) {
    if (text === "") return NaN;
    return zagMachine.computed!.parser!({ prop: (name: string) => ({ locale, formatOptions })[name as keyof Writing & "locale"] } as any).parse(text);
  }
  // Without formatOptions the field shows plain numbers, and a comma that a person types must not cut the rest off.
  const trimmed = text.trim();
  if (PLAIN.test(trimmed) || !isWrittenIn(locale, trimmed)) return parseFloat(text);
  const { group, decimal } = patternFor(locale);
  return parseFloat(trimmed.replace(group, "").replace(decimal, "."));
}

const asPlain = (number: number): string => (Number.isNaN(number) ? "" : String(number));

/** A text that the machine reads as `number`. */
function write(number: number, options: Writing): string {
  const { locale = "en-US", formatOptions, valueFormat } = options;
  if (formatOptions === undefined) return String(number);
  if (valueFormat !== "number") {
    const shown = new Intl.NumberFormat(locale, formatOptions).format(number);
    if (!Number.isNaN(read(shown, options))) return shown;
  }
  // Without rounding, and without what cannot be read back, such as "1.2K".
  const style = formatOptions.style === "percent" ? { style: "percent" } as const : {};
  return new Intl.NumberFormat(locale, { ...style, maximumFractionDigits: 20, useGrouping: false }).format(number);
}

/** Takes a value from the feature. "1234.5" is a plain number even in German, where nobody writes that. "1.234" is not, unless `valueFormat` says so. */
function toMachine(value: string, options: Writing): string {
  const { locale = "en-US", formatOptions, valueFormat } = options;
  const text = String(value).trim();
  if (formatOptions === undefined) return PLAIN.test(text) || !isWrittenIn(locale, text) ? value : asPlain(read(text, options));
  if (!PLAIN.test(text) || (valueFormat !== "number" && isWrittenIn(locale, text))) return value;
  return write(parseFloat(text), options);
}

const toPlain = (text: string, options: Writing): string =>
  (options.valueFormat === "number" ? asPlain(read(text, options)) : text);

/** A plain number stays the same when another locale or other formatOptions write it. */
function rewrite(text: string, before: Writing, now: Writing): string {
  const written = ({ locale, formatOptions }: Writing) => JSON.stringify([locale, formatOptions]);
  if (now.valueFormat !== "number" || written(before) === written(now)) return text;
  const number = read(text, before);
  return Number.isNaN(number) ? text : write(number, now);
}

const machine = {
  ...zagMachine,
  computed: {
    ...zagMachine.computed,
    valueAsNumber: ({ context, prop }: any) => read(context.get("value"), { locale: prop("locale"), formatOptions: prop("formatOptions") }),
  },
} as typeof zagMachine;

/** The text as it is, also while somebody is still typing it. */
const connect = (service: any, normalize: any): Api => ({ ...connectMachine(service, normalize), value: service.context.get("value") });

const sendsNumber = ({ options }: BehaviorHost): boolean => (options as Writing).valueFormat === "number";

function input({ api, element, host }: PartContext): Props {
  const field = element as HTMLInputElement;
  const { value, ...props } = api["getInputProps"]() as Props;
  // What somebody is typing stays as it is until they are done, or "1234" would turn into "1.00234".
  const isTyping = field.value === api["value"] && field.ownerDocument.activeElement === field;
  return { ...props, value: isTyping ? field.value : value, ...(sendsNumber(host) ? { name: undefined } : {}) };
}

function sendNumber(host: BehaviorHost): void {
  const { name, form, disabled } = host.options;
  const sent = sentField(host, "input", sendsNumber(host) ? { name, form, disabled } : null);
  if (sent === null) return;
  sent.type = "hidden";
  writeUnseen(sent, toPlain(host.api["value"], host.options as Writing));
}

defineHost({
  definition,
  machine,
  connect,
  conversions: {
    value: {
      toMachine: (value: string, options: ItemProps) => toMachine(value, options as Writing),
      toPlain: (text: string, options: ItemProps) => toPlain(text, options as Writing),
      rewrite: (text: string, before: ItemProps, now: ItemProps) => rewrite(text, before as Writing, now as Writing),
    },
    valueAsNumber: { toPlain: (_, options, { value }) => read(String(value ?? ""), options as Writing) },
  },
  parts: { input },
  refreshed: sendNumber,
  form: { values: ["value"], controls: ["input"] },
});
