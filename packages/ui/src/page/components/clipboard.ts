import { connect, machine } from "@zag-js/clipboard";
import { clipboard as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
