import { connect, machine } from "@zag-js/checkbox";
import { checkbox as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect, form: { values: ["checked"], controls: ["hiddenInput"] } });
