import { computed, defineFeature, runOn } from "@harpy/harpy";

/** A text field in the address, handled far away. */
export const Find = runOn.server(defineFeature("find").route("/find").authorize(() => true).render(({ url, navigate }) => {
  const wanted = computed(() => url().searchParams.get("for") ?? "");
  return (
    <>
      <h1>Find</h1>
      <input value={wanted} onInput={({ value }) => navigate(`?for=${value}`, { history: "replace" })} />
      <p>Looking for {wanted()}{url().hash}</p>
    </>
  );
}));

export const Secret = runOn.server(defineFeature("secret").route("/secret").authorize(() => false).title("Secret").render(() => <h1>Secret</h1>));

export const Slow = runOn.server(defineFeature("slow").route("/slow").authorize(() => true)
  .state(async () => (await Bun.sleep(700), "Slow"))
  .render(({ state }) => <h1>{state}</h1>));
