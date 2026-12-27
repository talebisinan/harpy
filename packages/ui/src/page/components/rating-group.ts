import { connect, machine } from "@zag-js/rating-group";
import { ratingGroup as definition } from "../../definitions.ts";
import type { PartContext, Props } from "../behavior.ts";
import { needsValue, unseen } from "../form.ts";
import { defineHost } from "../host.ts";

/** No star is -1 for the machine, which means nothing to a form. Where a rating is required, 0 is none either. */
function hiddenInput({ api, element, host }: PartContext): Props {
  const value = api["value"] as number;
  const isEmpty = value < 0 || (value === 0 && needsValue(host.options));
  const focus = () => element.parentElement?.querySelector<HTMLElement>("[role=radio][tabindex='0'], [role=radio]")?.focus();
  return unseen({ ...api["getHiddenInputProps"](), value: isEmpty ? "" : value }, focus);
}

defineHost({
  definition,
  machine,
  connect,
  parts: {
    control: ({ api, host }) => ({ ...api["getControlProps"](), "aria-required": host.options["required"] === true || undefined }),
    hiddenInput,
  },
  form: { values: ["value"], controls: ["control"] },
});
