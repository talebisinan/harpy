import type { FeatureStore } from "./feature-store.ts";
import type { Surroundings } from "./running-feature.ts";

/** What a feature can reach on a server when nobody's page is involved: the other features there. */
export function surroundingsIn(store: FeatureStore): Surroundings {
  const surroundings: Surroundings = {
    sendFor: sender => async (target, name, ...[payload]) => {
      const feature = target.name;
      if (!store.has(feature)) {
        return { status: "failed", reason: `"${feature}" runs in the browser, where a connection on the server cannot reach it` };
      }
      const running = await store.open(feature, sender.user);
      return running.perform(sender, [{ name, payload }], surroundings);
    },
    ask: async () => "unanswered",
  };
  return surroundings;
}
