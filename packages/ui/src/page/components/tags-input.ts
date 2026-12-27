import { connect, machine } from "@zag-js/tags-input";
import { tagsInput as definition } from "../../definitions.ts";
import { unseen } from "../form.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  parts: {
    input: ({ api, host }) => ({ ...api["getInputProps"](), "aria-required": host.options["required"] === true || undefined }),
    hiddenInput: ({ api, host }) => unseen(api["getHiddenInputProps"](), () => host.partsNamed("input")[0]?.focus()),
  },
  form: { values: ["value", "inputValue"], controls: ["input"] },
});
