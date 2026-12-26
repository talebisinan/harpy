import { connect, machine } from "@zag-js/tabs";
import { tabs as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
