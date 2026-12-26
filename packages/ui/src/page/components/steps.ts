import { connect, machine } from "@zag-js/steps";
import { steps as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  inspect: (host, { count }) => ({ count: count ?? host.partsNamed("item").length }),
});
