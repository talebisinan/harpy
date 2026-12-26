import { defineFeature } from "@harpy/harpy";

export const Home = defineFeature("home")
  .route("/")
  .state(0)
  .action("wave", "Wave once", count => count + 1)
  .render(({ state, send }) => (
    <>
      <h1>Home</h1>
      <button onClick={() => send("wave")}>Waved {state()} times</button>
    </>
  ));

export const NotFound = defineFeature("not-found")
  .route("/*")
  .title("Not found")
  .render(({ url }) => <h1>There is nothing at {url().pathname}</h1>);
