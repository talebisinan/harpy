import { connect, machine } from "@zag-js/collapsible";
import { collapsible as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
