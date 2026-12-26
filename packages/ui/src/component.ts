import type { Child, Component, EventHandler, MaybeLive } from "@harpy/jsx";
import { jsx, type JSX } from "@harpy/jsx/jsx-runtime";
import {
  capitalize, eventType, hostTag, itemAttribute, kebabCase, partToken, PARTS_ATTRIBUTE, stateEvent,
  type Definition, type ItemEventTypes, type ItemProp, type ItemPropTypes, type PartDefinition,
} from "./definition.ts";

type Given = Readonly<Record<string, unknown>>;

type OptionalName<P> = P extends `${infer Name extends keyof ItemPropTypes}?` ? Name : never;
type ItemPropsOf<Item extends readonly ItemProp[]> = {
  [Name in Extract<Item[number], keyof ItemPropTypes>]: MaybeLive<ItemPropTypes[Name]>;
} & {
  [Name in OptionalName<Item[number]>]?: MaybeLive<ItemPropTypes[Name] | undefined>;
};

type DomEventProp =
  | "onClick" | "onDblClick" | "onContextMenu" | "onKeyDown" | "onKeyUp" | "onInput" | "onChange" | "onSubmit"
  | "onFocus" | "onBlur" | "onFocusIn" | "onFocusOut" | "onPaste" | "onCopy" | "onCut" | "onScroll" | "onWheel"
  | "onPointerDown" | "onPointerUp" | "onPointerMove" | "onPointerEnter" | "onPointerLeave" | "onPointerCancel"
  | "onMouseEnter" | "onMouseLeave" | "onDragStart" | "onDragEnd" | "onDragOver" | "onDrop"
  | "onAnimationEnd" | "onTransitionEnd" | "onLoad" | "onError";

/** Without the catch-all for events, which would also swallow misspelled handlers such as `onValueChanged`. */
type AttributeProps = {
  [Name in keyof JSX.IntrinsicElements["div"] as Name extends `on${string}` | "children" ? never : Name]:
    JSX.IntrinsicElements["div"][Name];
};

/** What every part accepts: any attribute, any event and another element or component to be. */
export type ElementProps = AttributeProps & { [Name in DomEventProp]?: EventHandler } & {
  /** Renders the part as another element, or as a component that passes its props on to one. */
  as?: string | Component<any>;
  children?: Child;
};
type ItemEventsOf<P> = P extends { events: readonly (infer Name extends keyof ItemEventTypes)[] }
  ? { [Each in Name]?: ItemEventTypes[Each] }
  : {};
type OwnProps<P extends PartDefinition> = ItemPropsOf<P["item"]> & ItemEventsOf<P>;
type PartProps<P extends PartDefinition> = Omit<ElementProps, keyof OwnProps<P>> & OwnProps<P>;

type PropsOf<D> = D extends { readonly props?: infer Props } ? NonNullable<Props> : never;
type StateOf<D extends Definition> = Extract<keyof D["state"], keyof PropsOf<D>>;
type HandlersOf<D extends Definition> = Extract<D["state"][keyof D["state"]] | D["events"][number], keyof PropsOf<D>>;
type RootProps<D extends Definition> = {
  [Name in StateOf<D> | Extract<D["options"][number], keyof PropsOf<D>>]?: MaybeLive<PropsOf<D>[Name] | undefined>;
} & {
  [Name in HandlersOf<D>]?: PropsOf<D>[Name];
};
type FullRootProps<D extends Definition> = RootProps<D> & (D["parts"] extends { root: PartDefinition }
  ? Omit<ElementProps, keyof RootProps<D>>
  : { children?: Child });

export type ComponentOf<D extends Definition> = {
  readonly [Name in Exclude<keyof D["parts"], "root"> as Capitalize<Name & string>]: Component<PartProps<D["parts"][Name]>>;
} & { readonly Root: Component<FullRootProps<D>> };

/** Turns a definition into JSX components. They only describe elements, so they work wherever a feature runs. */
export function createComponent<const D extends Definition>(definition: D, fixedOptions: Given = {}): ComponentOf<D> {
  const parts: Record<string, Component<any>> = {};
  for (const [name, part] of Object.entries(definition.parts)) {
    parts[capitalize(name)] = createPart(definition, name, part);
  }
  return { ...parts, Root: createRoot(definition, fixedOptions, parts["Root"]) } as ComponentOf<D>;
}

function createPart(definition: Definition, name: string, part: PartDefinition): Component<Given> {
  const itemProps = part.item.map(prop => prop.replace("?", ""));
  const token = partToken(definition, name);
  const included = part.includes === undefined
    ? null
    : createPart(definition, part.includes, { tag: part.includes === "hiddenSelect" ? "select" : "input", item: [] });

  return given => {
    const [item, others] = split(given, itemProps);
    const [handlers, { as = part.tag, children, ...attributes }] = split(others, part.events ?? []);
    const outerParts = attributes[PARTS_ATTRIBUTE];
    return jsx(as as string | Component<any>, {
      ...attributes,
      ...listeners(Object.entries(handlers).map(([prop, handler]) => [eventType(prop), handler])),
      // The innermost part names the element. The outer ones only add behavior.
      "data-scope": definition.scope,
      "data-part": kebabCase(name),
      [PARTS_ATTRIBUTE]: outerParts === undefined ? token : `${String(outerParts)} ${token}`,
      ...(Object.keys(item).length === 0 ? {} : { [itemAttribute(definition)]: toJson(item) }),
      children: included === null ? children : [children as Child, jsx(included, {})],
    });
  };
}

function createRoot(definition: Definition, fixedOptions: Given, RootPart: Component<any> | undefined): Component<Given> {
  const states = Object.entries(definition.state) as [string, string][];
  const options = definition.options as readonly string[];
  const events = definition.events as readonly string[];

  return given => {
    const [optionValues, afterOptions] = split(given, options);
    const [stateValues, afterState] = split(afterOptions, states.map(([name]) => name));
    const [handlers, rest] = split(afterState, [...states.map(([, handler]) => handler), ...events]);
    return jsx(hostTag(definition), {
      "prop:options": toJson({ ...fixedOptions, ...optionValues }),
      ...Object.fromEntries(Object.entries(stateValues).map(([name, value]) => [`prop:${name}`, toJson(value)])),
      ...listeners([
        ...states.map(([state, handler]) => [stateEvent(state), handlers[handler]] as const),
        ...events.map(event => [eventType(event), handlers[event]] as const),
      ]),
      children: RootPart === undefined ? rest["children"] : jsx(RootPart, rest),
    });
  };
}

type Listener = (detail: unknown) => void;

function listeners(handlers: readonly (readonly [type: string, handler: unknown])[]): Given {
  return Object.fromEntries(handlers
    .filter(([, handler]) => handler !== undefined)
    .map(([type, handler]) => [`on${type}`, passDetail(handler as Listener)]));
}

/** Events of the same name can bubble up from native inputs. Those carry no detail. */
const passDetail = (listener: Listener): EventHandler => ({ detail }) => {
  if (detail !== undefined) listener(detail);
};

function split(given: Given, names: readonly string[]): [Record<string, unknown>, Record<string, unknown>] {
  const picked: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(given)) (names.includes(name) ? picked : rest)[name] = value;
  return [picked, rest];
}

/** JSON that stays live if any value in it is, whether `value` is one value or an object of them. */
function toJson(value: unknown): MaybeLive<string | undefined> {
  if (typeof value === "function") return () => JSON.stringify((value as () => unknown)());
  if (!isRecord(value) || !Object.values(value).some(each => typeof each === "function")) return JSON.stringify(value);
  return () => JSON.stringify(
    Object.fromEntries(Object.entries(value).map(([name, each]) => [name, typeof each === "function" ? each() : each])),
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
