import { connect, machine } from "@zag-js/toggle-group";
import { toggleGroup as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
