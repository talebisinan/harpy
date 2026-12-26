import { connect, machine } from "@zag-js/tooltip";
import { tooltip as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
