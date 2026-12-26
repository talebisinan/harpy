import { connect, machine } from "@zag-js/carousel";
import { carousel as definition } from "../../definitions.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  inspect: host => ({ slideCount: host.partsNamed("item").length }),
  setters: { page: "scrollTo" },
  parts: {
    // Several slides can share a page, and then there are more indicators than pages.
    indicator: ({ api, item }) => ({
      ...api["getIndicatorProps"](item),
      hidden: (item["index"] as number) >= api["pageSnapPoints"].length,
      "aria-current": item["index"] === api["page"] || undefined,
    }),
  },
  text: { progressText: ({ api }) => api["getProgressText"]() },
});
