import type { FeatureDefinition, Messages, Send, SendWithin } from "./feature.ts";

/** Lets a feature send its own messages by their name alone. */
export function sendWithin(feature: Pick<FeatureDefinition, "name">, send: Send): SendWithin<Messages> {
  const sendTo = send as (feature: Pick<FeatureDefinition, "name">, name: string, payload?: unknown) => ReturnType<Send>;
  return ((...args: [string, unknown?] | Parameters<typeof sendTo>) =>
    typeof args[0] === "string" ? sendTo(feature, args[0], args[1]) : sendTo(...(args as Parameters<typeof sendTo>))) as SendWithin<Messages>;
}
