import { createMachine } from "@zag-js/core";
import { field as definition } from "../../definitions.ts";
import type { Props } from "../behavior.ts";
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

defineHost({ definition, machine, connect });
