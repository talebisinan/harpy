import { connect, machine } from "@zag-js/splitter";
import { splitter as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  setters: { size: "setSizes" },
});
