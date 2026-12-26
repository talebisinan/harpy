import { connect, machine } from "@zag-js/rating-group";
import { ratingGroup as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({ definition, machine, connect });
