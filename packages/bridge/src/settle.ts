import type { Outcome } from "@harpy/protocol";

/** Never rejects. Nobody may be looking at the outcome, so a problem also goes to the console. */
export async function settle(feature: string, report: (error: unknown) => void, perform: () => Promise<Outcome>): Promise<Outcome> {
  try {
    const outcome = await perform();
    if (outcome.status !== "done") console.warn(`harpy: a message from a connection of "${feature}" ${outcome.status}: ${outcome.reason}`);
    return outcome;
  } catch (error) {
    report(error);
    return { status: "failed", reason: "The feature failed while handling the message" };
  }
}
