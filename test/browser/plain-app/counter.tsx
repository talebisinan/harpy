import { createState } from "@harpy/harpy";

export const Counter = () => {
  const count = createState(0);
  return <button onClick={() => count.set(count() + 1)}>{count() + 0}</button>;
};
