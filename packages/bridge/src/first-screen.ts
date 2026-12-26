import { render } from "@harpy/jsx";
import type { Outcome, PatchBatch, User } from "@harpy/protocol";
import { applyUpdates, effect } from "@harpy/reactive";
import { Hold } from "./hold.ts";
import type { FeatureStore } from "./feature-store.ts";
import { mapValues } from "./records.ts";
import type { RunningFeature } from "./running-feature.ts";
import { viewToolsFor } from "./view-tools.ts";

export interface FirstScreen {
  /** Null if the feature shows nothing. */
  readonly batch: PatchBatch | null;
  readonly title: string | null;
}

/** What a feature shows to `user` at first at this address. Null if the user may not see it, or if its items take too long to load. */
export async function drawFirstScreen(features: FeatureStore, name: string, user: User | null, address: string): Promise<FirstScreen | null> {
  if (!features.has(name) || !features.isAllowed(name, user)) return null;
  const feature = await features.open(name, user);
  const followed = await openFollowed(features, name, user);
  if (followed === null) return null;
  const endUses = [feature, ...Object.values(followed)].map(each => each.use());
  let first: PatchBatch | null = null;
  const hold = new Hold(applyUpdates);
  let title: string | null = null;
  try {
    const view = render(
      () => {
        const { parts } = feature;
        const read = (each: RunningFeature) => each.liveState(hold.until);
        const tools = viewToolsFor(parts, {
          state: read(feature), followed: mapValues(followed, read), address: () => address, send: refuseToSend, navigate: () => {},
        });
        // It can depend on something that is still on its way.
        effect(() => { title = (typeof parts.title === "function" ? parts.title(tools) : parts.title) ?? null; });
        return parts.render?.(tools);
      },
      batch => { first ??= batch; },
      hold.run,
    );
    applyUpdates();
    await hold.whenReleased;
    view.dispose();
    applyUpdates();
  } finally {
    for (const endUse of endUses) endUse();
  }
  return { batch: first, title };
}

/** The features that the views of this one follow, which are all on the server too. Null if the user may not use one of them. */
async function openFollowed(features: FeatureStore, name: string, user: User | null): Promise<Record<string, RunningFeature> | null> {
  const follows = Object.entries(features.followedBy(name) ?? {});
  if (follows.some(([, followed]) => !features.isAllowed(followed.name, user))) return null;
  return Object.fromEntries(await Promise.all(follows.map(async ([as, followed]) => [as, await features.open(followed.name, user)] as const)));
}

/** Drawing must not change anything, because it happens before anybody has the page. */
const refuseToSend = async (): Promise<Outcome> =>
  ({ status: "failed", reason: "Nothing can be sent while the first screen is drawn on the server" });
