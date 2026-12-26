import { connect, machine } from "@zag-js/toggle";
import { toggle as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
