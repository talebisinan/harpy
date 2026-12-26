import { Refused, type PagedRepository } from "@harpy/harpy";
import { Database } from "bun:sqlite";
import type { Order, OrderQuery } from "./order.ts";

const db = new Database(":memory:");
db.run("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT COLLATE NOCASE, total REAL, paid INTEGER)");
db.run(`
  WITH RECURSIVE n(id) AS (SELECT 1 UNION ALL SELECT id + 1 FROM n WHERE id < ?)
  INSERT INTO orders
  SELECT id, json_extract('["Ada","Ben","Cleo","Dan","Eva","Finn","Gus","Hana","Ida","Jon"]', '$[' || (id % 10) || ']') || ' ' || id, (id * 37) % 500, id % 3 > 0 FROM n`,
  [Number(process.env["ORDERS"] ?? 1_000_000)]);
db.run("CREATE INDEX orders_by_customer ON orders (customer)");

const FITS = "($search IS NULL OR customer LIKE $search || '%') AND ($unpaid IS NULL OR paid = 0)";
const valuesOf = ({ search, unpaid }: OrderQuery) => ({ $search: search || null, $unpaid: unpaid || null });
const toOrder = (row: Order): Order => ({ ...row, paid: Boolean(row.paid) });

export const orders: PagedRepository<Order, OrderQuery> = {
  load: ({ offset, limit, ...query }) =>
    db.query<Order, any>(`SELECT * FROM orders WHERE ${FITS} ORDER BY id LIMIT $limit OFFSET $offset`)
      .all({ ...valuesOf(query), $limit: limit, $offset: offset }).map(toOrder),
  count: query => db.query<{ count: number }, any>(`SELECT count(*) AS count FROM orders WHERE ${FITS}`).get(valuesOf(query))!.count,
  get(id) {
    const row = db.query<Order, [number]>("SELECT * FROM orders WHERE id = ?").get(id);
    return row && toOrder(row);
  },
  save({ id, customer, total, paid }) {
    const same = db.query("SELECT 1 FROM orders WHERE customer = ? AND id <> ?").get(customer, id);
    if (same !== null) throw new Refused(`${customer} already has an order`);
    db.query("INSERT INTO orders VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO UPDATE SET customer = ?2, total = ?3, paid = ?4").run(id, customer, total, paid);
  },
  delete: id => db.query("DELETE FROM orders WHERE id = ?").run(id),
};

export function payAll(): void {
  db.run("UPDATE orders SET paid = 1 WHERE paid = 0");
}
