import { connect, machine } from "@zag-js/number-input";
import { numberInput as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
