import { scrolledIn } from "./scrolling.ts";
import { findSame, identify, type Identity } from "./identity.ts";
import { buildContent, describeContent, elementAt, pathTo, showSame, type Path, type StillNode } from "./still.ts";

/** From the last visit to this page. */
const LAST = "data-harpy-last-screen";
/** From the server, as part of the page. */
const FIRST = "data-harpy-first-screen";
type Field = HTMLInputElement | HTMLTextAreaElement;

/** What a person did before the app was there, to be done again once it is. */
interface EarlyAction {
  readonly path: Path;
  /** Finds the element on a screen that differs from the early one. Null if it could be another one there. */
  readonly identity: Identity | null;
  repeat(node: Element): void;
}

/** Something to see until the view itself is there: what the server drew, or what the last visit ended with. */
export class EarlyScreen {
  readonly #container: Element;
  readonly #name: string;
  #path = location.pathname;
  readonly #keepsLast: boolean;
  readonly #actions: EarlyAction[] = [];
  #shown: readonly StillNode[] | null = null;

  /** `name` tells apart the views on one page. `keepsLast` says whether to store the screen for the next visit. */
  constructor(container: Element, name: string, keepsLast: boolean) {
    this.#keepsLast = keepsLast;
    this.#container = container;
    this.#name = name;
  }

  /** From now on, the view shows what belongs to another path. */
  moveTo(path: string): void {
    this.#path = path;
  }

  /** `replacesOther` says that the container still has the content of another view. */
  show(replacesOther: boolean): void {
    if (this.#container.hasAttribute(FIRST)) {
      this.#shown = describeContent(this.#container);
    } else {
      const last = this.#keepsLast ? this.#load() : null;
      if (last !== null) {
        this.#container.replaceChildren(...buildContent(this.#container.ownerDocument, last));
        this.#container.setAttribute(LAST, "");
      } else if (!this.#container.hasChildNodes()) return;
      // Whatever the page itself has there, such as "Loading", also goes once the view is there.
      this.#shown = last ?? (replacesOther ? [] : describeContent(this.#container));
    }
    this.#listen();
  }

  /** Keeps showing what a view left behind until that view has started again. */
  keep(): void {
    if (this.#shown !== null || !this.#container.hasChildNodes()) return;
    this.#shown = describeContent(this.#container);
    this.#listen();
  }

  #listen(): void {
    for (const type of ["click", "input", "submit"]) this.#container.addEventListener(type, this.#collect, true);
  }

  /** Runs `draw`, which writes to the container. The first time, the view replaces the early screen in the same frame. */
  update(draw: () => void): void {
    const shown = this.#shown;
    if (shown === null) return draw();
    const restoreScrolling = scrolledIn(this.#container);
    const restoreFocus = this.#findFocus();
    const pressed = this.#findPressed();
    this.clear();
    draw();
    restoreScrolling();
    const isSame = showSame(shown, describeContent(this.#container));
    const actions = [...restoreFocus, ...this.#actions.splice(0), ...pressed];
    // Found before the first one runs, because it can change the page. On any other screen, the same place could be a different row or button.
    const elements = actions.map(({ path, identity }) => (isSame ? elementAt(path, this.#container) : findSame(identity, this.#container)));
    for (const [index, { repeat }] of actions.entries()) if (elements[index] !== undefined) repeat(elements[index]);
  }

  /** Takes the early screen away, if it is still there. */
  clear(): void {
    if (this.#shown === null) return;
    this.#shown = null;
    for (const type of ["click", "input", "submit"]) this.#container.removeEventListener(type, this.#collect, true);
    this.#container.removeAttribute(LAST);
    this.#container.removeAttribute(FIRST);
    this.#container.replaceChildren();
  }

  get #key(): string {
    return `harpy:last-screen:${this.#path}:${this.#name}`;
  }

  save(isWanted = this.#keepsLast): void {
    // An early screen on display is not the view's own.
    if (!isWanted || this.#shown !== null) return;
    try {
      localStorage.setItem(this.#key, JSON.stringify(describeContent(this.#container)));
    } catch {
      // No room, or no permission to store anything. An older screen could mislead.
      this.forget();
    }
  }

  forget(): void {
    try {
      localStorage.removeItem(this.#key);
    } catch {
      // Without permission nothing was stored.
    }
  }

  #load(): readonly StillNode[] | null {
    try {
      const nodes = JSON.parse(localStorage.getItem(this.#key) ?? "null") as readonly StillNode[] | null;
      return nodes === null || nodes.length === 0 ? null : nodes;
    } catch {
      return null;
    }
  }

  readonly #collect = (event: Event): void => {
    const target = event.target as Element;
    const where = this.#locate(target);
    if (event instanceof MouseEvent) {
      // The browser can follow a link without the app, unless the app wants to handle it.
      if (target.closest("a[href]") !== null && target.closest("[preventdefault\\:click]") === null) return;
      this.#actions.push({ ...where, repeat: node => void node.dispatchEvent(new MouseEvent(event.type, event)) });
    } else if (event.type === "input" && "value" in target && !isChoice(target)) {
      const { value } = target as Field;
      this.#actions.push({ ...where, repeat: node => type(node as Field, value) });
    }
    // A choice follows from the click on it, and sending a form from the click on its button.
    if (event.type !== "input") event.preventDefault();
    event.stopPropagation();
  };

  /** The browser makes no click if the element is replaced before the person lets go. */
  #findPressed(): EarlyAction[] {
    const element = [...this.#container.querySelectorAll(":active")].at(-1);
    return element === undefined ? [] : [{ ...this.#locate(element), repeat: clickOnRelease }];
  }

  #locate(element: Element): Omit<EarlyAction, "repeat"> {
    return { path: pathTo(element, this.#container), identity: identify(element, this.#container) };
  }

  #findFocus(): EarlyAction[] {
    const { activeElement } = this.#container.ownerDocument;
    if (activeElement === null || activeElement === this.#container || !this.#container.contains(activeElement)) return [];
    const { selectionStart, selectionEnd } = activeElement as Partial<Field>;
    // Runs before the typed text is there, so the cursor is set again after it.
    const focus = { ...this.#locate(activeElement), repeat: (node: Element) => (node as HTMLElement).focus({ preventScroll: true }) };
    if (typeof selectionStart !== "number") return [focus];
    this.#actions.push({ ...focus, repeat: node => (node as Field).setSelectionRange(selectionStart, selectionEnd!) });
    return [focus];
  }
}

function clickOnRelease(pressed: Element): void {
  const click = (event: PointerEvent) => {
    if (pressed.contains(event.target as Node)) event.target!.dispatchEvent(new MouseEvent("click", event));
  };
  pressed.ownerDocument.addEventListener("pointerup", click, { once: true });
}

function isChoice(element: Element): boolean {
  return element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio");
}

function type(field: Field, value: string): void {
  field.value = value;
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
}
