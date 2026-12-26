import { connect, machine } from "@zag-js/popover";
import { popover as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
