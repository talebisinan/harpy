import { connect, machine } from "@zag-js/password-input";
import { passwordInput as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

// The browser resets what was typed. It is a native field that no machine writes into.
defineHost({ definition, machine, connect, form: { values: [], controls: ["input"] } });
