import { connect, machine } from "@zag-js/radio-group";
import { radioGroup as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  parts: {
    // The machine also disables what can only be read, and then a form does not send it.
    itemHiddenInput: ({ api, item }) => ({ ...api["getItemHiddenInputProps"](item), disabled: api["getItemState"](item).disabled }),
  },
  form: { values: ["value"], controls: ["root"] },
});
