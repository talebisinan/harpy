import { connect, machine } from "@zag-js/slider";
import { slider as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  parts: {
    hiddenInput: ({ api, item, host }) => ({ ...api["getHiddenInputProps"](item), disabled: host.options["disabled"] === true }),
  },
  text: { valueText: ({ api }) => api["value"].join(" – ") },
  form: { values: ["value"], controls: ["thumb"] },
});
