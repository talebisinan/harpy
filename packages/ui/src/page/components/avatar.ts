import { connect, machine } from "@zag-js/avatar";
import { avatar as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
