import { VirtualList, For, type Live } from "@harpy/harpy";
import { z } from "zod";
import { buildOrders, Order } from "./orders.ts";

export type Orders = readonly Order[];
const Size = z.object({ count: z.number().int(), seed: z.number().int() });
type Size = z.infer<typeof Size>;

/** Kept ready, so that showing data can be measured without the time it takes to get it. */
let prepared: Orders = [];

/** What the messages of every board do. */
export const PREPARE = { description: "Get orders ready without showing them", inputSchema: Size };
export const REPLACE_ALL = { description: "Show these orders instead", inputSchema: z.array(Order) };
export const prepare = ({ count, seed }: Size): void => void (prepared = buildOrders(count, seed));
export const showPrepared = (): Orders => prepared;
export const replaceAll = (_: Orders, orders: Orders): Orders => orders;

export async function fetchOrders(): Promise<Order[]> {
  const response = await fetch("/orders");
  return response.json() as Promise<Order[]>;
}

interface BoardProps {
  orders: Live<Orders>;
  onShow: () => void;
  onLoad: () => void;
}

const Board = ({ onShow, onLoad, children }: Omit<BoardProps, "orders"> & { children: any }) => (
  <>
    <p><button class="show" onClick={onShow}>Show</button> <button class="load" onClick={onLoad}>Load</button></p>
    <div class="table" role="table">{children}</div>
  </>
);

export const VirtualBoard = ({ orders, ...actions }: BoardProps) => (
  <Board {...actions}><VirtualList each={orders}>{order => <Row order={order} />}</VirtualList></Board>
);

export const KeyedBoard = ({ orders, ...actions }: BoardProps) => (
  <Board {...actions}><For each={orders} key={order => order.id}>{order => <Row order={order} />}</For></Board>
);

export const TableBoard = ({ orders, ...actions }: BoardProps) => (
  <Board {...actions}>
    <table>
      <VirtualList each={orders}>
        {order => (
          <tr class="row">
            <td>{() => order().id}</td>
            <td>{() => order().name}</td>
            <td>{() => order().city}</td>
            <td>{() => order().owner}</td>
            <td>{() => order().price}</td>
            <td class={() => (order().change < 0 ? "down" : "up")}>{() => order().change}</td>
            <td>{() => order().quantity}</td>
            <td>{() => order().note}</td>
            <td>{() => order().state}</td>
          </tr>
        )}
      </VirtualList>
    </table>
  </Board>
);

const Row = ({ order }: { order: Live<Order> }) => (
  <div class="row" role="row">
    <span role="cell">{() => order().id}</span>
    <span role="cell">{() => order().name}</span>
    <span role="cell">{() => order().city}</span>
    <span role="cell">{() => order().owner}</span>
    <span role="cell">{() => order().price}</span>
    <span role="cell" class={() => (order().change < 0 ? "down" : "up")}>{() => order().change}</span>
    <span role="cell">{() => order().quantity}</span>
    <span role="cell">{() => order().note}</span>
    <span role="cell">{() => order().state}</span>
  </div>
);
