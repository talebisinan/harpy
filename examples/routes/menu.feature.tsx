import { defineFeature, For, runOn } from "@harpy/harpy";

const LINKS = [["/", "Home"], ["/books", "Books"], ["/search", "Search"]] as const;

/** Has no route, so it is on every page. */
export const Menu = runOn.both(
  defineFeature("menu").render(({ url }) => (
    <For each={LINKS} key={([path]) => path}>
      {link => <a href={link()[0]} aria-current={url().pathname === link()[0] ? "page" : null}>{link()[1]}</a>}
    </For>
  )),
);
