import { connect, machine } from "@zag-js/tags-input";
import { tagsInput as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
