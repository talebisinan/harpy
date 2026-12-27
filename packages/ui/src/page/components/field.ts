import { createMachine } from "@zag-js/core";
import { field as definition } from "../../definitions.ts";
import type { PartContext, Props } from "../behavior.ts";
import { addField, controlsOf, tellMembers } from "../form.ts";
import { defineHost } from "../host.ts";

const machine = createMachine<any>({
  initialState: () => "idle",
  states: { idle: {} },
});

function connect({ prop, scope }: any): Record<string, () => Props> {
  const id = (part: string) => `${scope.id}:${part}`;
  const isSet = (option: string): boolean => prop(option) === true;
  const state = {
    "data-invalid": isSet("invalid") ? "" : undefined,
    "data-disabled": isSet("disabled") ? "" : undefined,
    "data-required": isSet("required") ? "" : undefined,
    "data-readonly": isSet("readOnly") ? "" : undefined,
  };
  const described = ["description", ...(isSet("invalid") ? ["error"] : [])].map(id).filter(each => scope.getById(each) !== null);
  return {
    getRootProps: () => state,
    getLabelProps: () => ({ ...state, id: id("label"), for: id("control") }),
    getControlProps: () => ({
      ...state,
      id: id("control"),
      disabled: isSet("disabled") || undefined,
      required: isSet("required") || undefined,
      readonly: isSet("readOnly") || undefined,
      "aria-invalid": isSet("invalid") || undefined,
      "aria-describedby": described.join(" ") || undefined,
    }),
    getDescriptionProps: () => ({ ...state, id: id("description") }),
    getErrorMessageProps: () => ({ ...state, id: id("error"), "aria-live": "polite", hidden: !isSet("invalid") }),
  };
}

/** Leads to the component in the Field if there is no Control. */
function label({ api, host }: PartContext): Props {
  const props = api["getLabelProps"]() as Props;
  const component = host.partsNamed("control").length > 0 ? undefined : controlsOf(host)[0];
  if (component === undefined) return props;
  const target = component.focusTarget;
  // The browser would press a button, which opens a list or a window, and choose a radio button.
  const isField = target instanceof HTMLInputElement && target.type !== "radio";
  // Looked up at the click: what is disabled now has nothing to focus, and an Editable changes what it shows.
  return { ...props, for: isField ? target.id : undefined, onclick: () => component.focusTarget?.focus() };
}

defineHost({ definition, machine, connect, parts: { label }, connected: addField, refreshed: tellMembers });
