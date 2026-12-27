import { connect, machine } from "@zag-js/switch";
import { switchDefinition as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect, form: { values: ["checked"], controls: ["hiddenInput"] } });
