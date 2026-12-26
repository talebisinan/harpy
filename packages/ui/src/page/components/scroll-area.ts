import { connect, machine } from "@zag-js/scroll-area";
import { scrollArea as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  parts: {
    // The keyboard can only scroll what has the focus.
    viewport: ({ api }) => ({
      ...api["getViewportProps"](), role: undefined, tabindex: api["hasOverflowX"] || api["hasOverflowY"] ? 0 : undefined,
    }),
    scrollbar: ({ api, item }) => ({
      ...api["getScrollbarProps"](item),
      hidden: item["orientation"] === "horizontal" ? !api["hasOverflowX"] : !api["hasOverflowY"],
    }),
  },
});
