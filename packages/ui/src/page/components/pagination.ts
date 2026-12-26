import { connect, machine, type Pages } from "@zag-js/pagination";
import { pagination as definition } from "../../definitions.ts";
import type { Generated } from "../behavior.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  parts: {
    item: ({ api, item }) => api["getItemProps"]({ type: "page", value: item["page"] }),
    ellipsis: ({ api, host, element }) => api["getEllipsisProps"]({ index: host.partsNamed("ellipsis").indexOf(element) }),
    list: () => ({}),
  },
  fill: {
    list: ({ api }) => (api["pages"] as Pages).map((page, index): Generated => (page.type === "page"
      ? { tag: "button", props: api["getItemProps"](page), text: String(page.value) }
      : { tag: "span", props: api["getEllipsisProps"]({ index }), text: "…" })),
  },
});
