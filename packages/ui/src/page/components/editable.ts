import * as zag from "@zag-js/editable";
import { editable as definition } from "../../definitions.ts";
import type { Api, PartContext, Props } from "../behavior.ts";
import { defineHost } from "../host.ts";

function connect(service: any, normalize: any): Api {
  const { editing, edit, submit, ...api } = zag.connect(service, normalize);
  return { ...api, edit: editing, setEdit: (wanted: boolean) => (wanted ? edit() : submit()) };
}

/** The field is only visible while somebody edits it, and the browser cannot complain about a field that nobody sees. */
function input({ api, element }: PartContext): Props {
  const openToComplain = () => {
    const field = element as HTMLInputElement;
    const isFirst = field.form === null || [...field.form.elements].find(each => each.matches(":invalid:not(fieldset)")) === field;
    if (api["edit"] || !isFirst) return;
    // At once, because the browser looks for it right after this event.
    field.hidden = false;
    field.style.visibility = "";
    api["setEdit"](true);
  };
  return { ...api["getInputProps"](), oninvalid: openToComplain };
}

defineHost({
  definition,
  machine: zag.machine,
  connect,
  parts: {
    input,
    preview: ({ api }) => {
      const { children: _, ...props } = api["getPreviewProps"]();
      return props;
    },
  },
  text: { preview: ({ api }) => api["valueText"] },
  // Cancel goes back to the previous value, which must not be one from before the reset.
  form: { values: ["value", "previousValue"], controls: ["input"], buttons: ["preview"] },
});
