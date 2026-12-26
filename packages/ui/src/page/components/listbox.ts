import { collection, connect, machine } from "@zag-js/listbox";
import { listbox as definition } from "../../definitions.ts";
import { collectionFrom, listParts } from "../collections.ts";
import { defineHost } from "../host.ts";

defineHost({
  definition,
  machine,
  connect,
  inspect: collectionFrom(items => collection({ items })),
  parts: listParts,
});
