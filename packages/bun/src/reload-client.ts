/*
 * Runs in every page during development, apart from the app's own code, so that it works even if that does not.
 */
import type { BeforeReload } from "@harpy/bridge/development";

/** What the server says about the newest code, when a page connects and after every change. */
export interface PageStatus {
  /** Changes with everything that needs a reload. Null until the app was built once. */
  readonly version: string | null;
  /** The address of the styles. */
  readonly styles: string | null;
  /** What is wrong with the code. */
  readonly problem: string | null;
}

/** The same as in "@harpy/bridge/development", which would bring all code for features with it. */
const BEFORE_RELOAD: typeof import("@harpy/bridge/development").BEFORE_RELOAD = "harpy:before-reload";
const STYLES = 'link[rel="stylesheet"][href^="/harpy/page.css"]';
const TRY_AGAIN_AFTER_MS = 300;

const loadedVersion = (document.currentScript as HTMLScriptElement).dataset["version"];
let isReloading = false;
let problemShown: HTMLElement | null = null;

function connect(): void {
  const socket = new WebSocket(`${location.protocol.replace("http", "ws")}//${location.host}/harpy/reload`);
  socket.onmessage = ({ data }) => follow(JSON.parse(data) as PageStatus);
  // The server is being started again.
  socket.onclose = () => setTimeout(connect, TRY_AGAIN_AFTER_MS);
}

function follow({ version, styles, problem }: PageStatus): void {
  showProblem(problem);
  if (problem !== null) return;
  if (version !== loadedVersion) void reload();
  else if (styles !== null) replaceStyles(styles);
}

async function reload(): Promise<void> {
  if (isReloading) return;
  isReloading = true;
  const work: Promise<void>[] = [];
  const detail: BeforeReload = { waitUntil: promise => void work.push(promise) };
  dispatchEvent(new CustomEvent(BEFORE_RELOAD, { detail }));
  await Promise.allSettled(work);
  location.reload();
}

/** The old styles stay until the new ones are there, so the page never shows without any. */
function replaceStyles(address: string): void {
  const links = [...document.querySelectorAll<HTMLLinkElement>(STYLES)];
  const last = links.at(-1);
  if (last === undefined || last.getAttribute("href") === address) return;
  const link = last.cloneNode() as HTMLLinkElement;
  link.href = address;
  link.onload = () => links.forEach(old => old.remove());
  last.after(link);
}

function showProblem(problem: string | null): void {
  problemShown?.remove();
  problemShown = null;
  if (problem === null) return;
  problemShown = document.createElement("harpy-problem");
  // Apart from the page's own styles.
  const root = problemShown.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      section { position: fixed; inset: 0; z-index: 2147483647; overflow: auto; box-sizing: border-box; padding: 2rem;
        background: rgb(20 20 22 / .94); color: #eee; font: 14px/1.6 ui-monospace, monospace; }
      h1 { margin: 0 0 1rem; font-size: 1rem; color: #ff8a80; }
      pre { margin: 0; white-space: pre-wrap; font: inherit; }
      button { position: absolute; top: 1.5rem; right: 1.5rem; padding: .25rem .75rem; font: inherit; color: inherit;
        background: none; border: 1px solid #777; border-radius: .375rem; }
    </style>
    <section role="alert"><h1>The code has a problem</h1><pre></pre><button>Hide</button></section>`;
  root.querySelector("pre")!.textContent = problem;
  const shown = problemShown;
  root.querySelector("button")!.onclick = () => shown.remove();
  document.documentElement.append(shown);
}

connect();
