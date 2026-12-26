/** Plain components. They don't know where the orders come from. */
import { createState, type FormFields, type Live } from "@harpy/harpy";
import type { Order } from "./order.ts";

interface OrderFormProps {
  /** Returns what is wrong with the order, or an empty text once it is added. */
  readonly onAdd: (fields: FormFields) => Promise<string>;
}

export function OrderForm({ onAdd }: OrderFormProps) {
  const problem = createState("");
  return (
    <>
      <form onSubmit={async ({ formData }) => problem.set(await onAdd(formData!))}>
        <input name="id" aria-label="Number" /> <input name="customer" aria-label="Customer" /> <input name="total" aria-label="Total" />
        <button>Add</button>
      </form>
      <p role="alert">{problem()}</p>
    </>
  );
}

interface OrderRowProps {
  readonly order: Live<Order>;
  readonly onPaid: (paid: boolean) => void;
  readonly onRemove: () => void;
}

export function OrderRow({ order, onPaid, onRemove }: OrderRowProps) {
  return (
    <div class="order">
      <a href={`/orders/${order().id}`}>{order().id}</a> <b>{order().customer}</b> <span>{order().total}</span>
      <input
        type="checkbox" checked={order().paid} aria-label={`Paid: ${order().customer}`}
        onChange={() => onPaid(!order().paid)}
      />
      <button onClick={onRemove}>Remove</button>
    </div>
  );
}
