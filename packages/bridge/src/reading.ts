import { Refused } from "./messages.ts";
import type { RunningFeature } from "./running-feature.ts";

/** Answers an agent that asks for a part of the state, as JSON. It learns why if that is not possible. */
export async function readFor(feature: RunningFeature, input: unknown, report: (error: unknown) => void): Promise<string> {
  try {
    return await feature.read(input);
  } catch (error) {
    if (error instanceof Refused) return JSON.stringify({ status: "refused", reason: error.message, fieldErrors: error.fieldErrors });
    report(error);
    return JSON.stringify({ status: "failed", reason: "The items could not be loaded" });
  }
}
