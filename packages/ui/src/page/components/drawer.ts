import { connect, machine } from "@zag-js/drawer";
import { drawer as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
