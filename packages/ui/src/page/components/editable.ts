import * as zag from "@zag-js/editable";
import { editable as definition } from "../../definitions.ts";
import type { Api } from "../behavior.ts";
import { defineHost } from "../host.ts";

function connect(service: any, normalize: any): Api {
  const { editing, edit, submit, ...api } = zag.connect(service, normalize);
  return { ...api, edit: editing, setEdit: (wanted: boolean) => (wanted ? edit() : submit()) };
}

defineHost({
  definition,
  machine: zag.machine,
  connect,
  parts: {
    preview: ({ api }) => {
      const { children: _, ...props } = api["getPreviewProps"]();
      return props;
    },
  },
  text: { preview: ({ api }) => api["valueText"] },
});
