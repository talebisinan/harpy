import { connect, machine } from "@zag-js/password-input";
import { passwordInput as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
