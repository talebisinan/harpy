import { connect, machine } from "@zag-js/dialog";
import { dialog as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
