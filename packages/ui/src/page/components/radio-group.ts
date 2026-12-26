import { connect, machine } from "@zag-js/radio-group";
import { radioGroup as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
