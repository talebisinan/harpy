import { connect, machine } from "@zag-js/progress";
import { progress as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  text: { valueText: ({ api }) => api["valueAsString"] },
});
