import { connect, machine } from "@zag-js/pin-input";
import { pinInput as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect, form: { values: ["value"], controls: ["control"] } });
