import { mount, recordMessages } from "@harpy/bridge/page";
import { DebugView } from "./debug-view.tsx";
import { STYLES } from "./styles.ts";

/* `serveApp({ debug: true })` imports this file before anything else of the app. */

const page = recordMessages();

// Styles of the app must not reach the view, nor the other way round.
// Defined, so that it does not look like a component whose code is missing.
customElements.define("harpy-debug", class extends HTMLElement {});
const host = document.createElement("harpy-debug");
const root = host.attachShadow({ mode: "open" });
const style = document.createElement("style");
style.textContent = STYLES;
const container = document.createElement("div");
root.append(style, container);
document.body.append(host);

mount(() => DebugView({ page }), container);
