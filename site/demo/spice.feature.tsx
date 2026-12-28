import { createState, defineFeature, Refused } from "@harpy/harpy";
import { z } from "zod";

const SILO = 500;
const Load = z.object({ tons: z.number().int().min(1).max(100) });

/** Runs in a Web Worker of your browser, so this page needs no server. */
export const Spice = defineFeature("spice")
  .describe("The spice in a silo, in tons.")
  .state(0)
  .read(tons => ({ tons, holds: SILO }))
  .action("harvest", { description: "Add a load of spice", inputSchema: Load }, (stored, { tons }) => {
    if (stored + tons > SILO) throw new Refused(`The silo holds ${SILO} tons`);
    return stored + tons;
  })
  .action("ship", { description: "Ship all the spice", agents: "askFirst" }, () => 0)
  .render(({ state, send }) => {
    const refusal = createState("");
    const harvest = async (tons: number) => {
      const outcome = await send("harvest", { tons });
      refusal.set(outcome.status === "done" ? "" : outcome.reason);
    };
    return (
      <>
        <p><output>{state()}</output> of {SILO} tons of spice</p>
        <meter min={0} max={SILO} value={state()} aria-label="Spice in the silo" />
        <p>
          <button onClick={() => harvest(40)}>Harvest 40 tons</button>
          <button onClick={() => harvest(100)}>Harvest 100 tons</button>
          <button onClick={() => { refusal.set(""); send("ship"); }}>Ship it all</button>
        </p>
        <p role="status">{refusal()}</p>
      </>
    );
  });
