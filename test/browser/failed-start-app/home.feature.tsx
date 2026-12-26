import { defineFeature } from "@harpy/harpy";

export const Home = defineFeature("home").route("/").render(() => <h1>Home</h1>);
export const Menu = defineFeature("menu").render(() => (
  <nav>
    <a href="/">home</a>
    {["background", "page", "server", "both"].map(place => (
      <><a href={`/${place}-items`}>{place} items</a> <a href={`/${place}-crash`}>{place} crash</a> </>
    ))}
  </nav>
));
