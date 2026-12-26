import { connect, machine } from "@zag-js/navigation-menu";
import { navigationMenu as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
