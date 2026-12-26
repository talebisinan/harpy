import { defineFeature, runOn } from "@harpy/harpy";
import { KeyedBoard, fetchOrders, PREPARE, prepare, REPLACE_ALL, replaceAll, showPrepared, type Orders } from "./board.tsx";

export const ForOnPage = runOn.page(defineFeature("for-page")
  .state([] as Orders)
  .action("prepare", PREPARE)
  .after("prepare", prepare)
  .action("showPrepared", "Show the prepared orders", showPrepared)
  .action("replaceAll", REPLACE_ALL, replaceAll)
  .render(({ state, send }) => (
    <KeyedBoard
      orders={state}
      onShow={() => void send("showPrepared")}
      onLoad={async () => void send("replaceAll", await fetchOrders())}
    />
  )));
