import { connect, machine } from "@zag-js/slider";
import { slider as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  text: { valueText: ({ api }) => api["value"].join(" – ") },
});
