import { connect, machine, parse, type Color } from "@zag-js/color-picker";
import { colorPicker as definition } from "../../definitions.ts";
import type { PartContext, Props } from "../behavior.ts";
import { defineHost } from "../host.ts";

const FORMATS = ["rgba", "hsla", "hsba"];

const isOpaque = (color: Color): boolean => color.getChannelValue("alpha") === 1;
const toHex = (color: Color): string => color.toString(isOpaque(color) ? "hex" : "hexa").toLowerCase();

/** Swatches show the chosen color unless they have one of their own. */
const swatchPart = (getter: string) => ({ api, item }: PartContext): Props =>
  api[getter]({ ...item, value: item["value"] ?? api["value"] });

defineHost({
  definition,
  machine,
  connect,
  conversions: { value: { toMachine: (color: string) => parse(color), toPlain: toHex } },
  parts: {
    swatch: swatchPart("getSwatchProps"),
    swatchIndicator: swatchPart("getSwatchIndicatorProps"),
    // A form gets the same text as the feature, whatever format is shown.
    hiddenInput: ({ api, host: { machine: { service } } }) => ({
      type: "hidden", name: service.prop("name"), disabled: service.prop("disabled"), value: toHex(api["value"]),
    }),
  },
  form: {
    values: ["value"],
    // The person may have changed the format, which is not a part of the value.
    firstValue: (_, first: Color, { context }) => first.toFormat(context.get("format")),
    controls: [],
    buttons: ["trigger"],
  },
  text: {
    valueText: ({ api }) => api["valueAsString"],
    channelSliderValueText: ({ api, item }) => api["getChannelValueText"](item["channel"], document.documentElement.lang || "en-US"),
  },
  fill: {
    formatSelect: ({ element }) => (element.childElementCount > 0
      ? null
      : FORMATS.map(format => ({ tag: "option", props: { value: format }, text: format.slice(0, -1).toUpperCase() }))),
  },
});
