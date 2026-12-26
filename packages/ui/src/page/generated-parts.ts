import type { Generated } from "./behavior.ts";
import { PartProps } from "./part-props.ts";

/**
 * Elements that the page adds by itself, because the feature cannot know them
 * or would be too late, such as the days of the next month. They are reused
 * by position, so moving on by a month changes 42 cells instead of replacing them.
 */
export class GeneratedParts {
  readonly #props = new PartProps();
  readonly #elements = new Set<HTMLElement>();

  fill(parent: HTMLElement, wanted: readonly Generated[]): void {
    wanted.forEach((generated, index) => this.#update(this.#elementAt(parent, index, generated.tag), generated));
    while (parent.children.length > wanted.length) parent.lastElementChild!.remove();
  }

  /** Stops listening on elements that are gone. */
  forgetRemoved(): void {
    for (const element of this.#elements) if (!element.isConnected) this.#elements.delete(element);
    this.#props.keepOnly(this.#elements);
  }

  releaseAll(): void {
    this.#props.releaseAll();
  }

  #elementAt(parent: HTMLElement, index: number, tag: string): HTMLElement {
    const existing = parent.children[index] as HTMLElement | undefined;
    if (existing?.localName === tag) return existing;
    const element = document.createElement(tag);
    if (existing === undefined) parent.append(element);
    else existing.replaceWith(element);
    this.#elements.add(element);
    return element;
  }

  #update(element: HTMLElement, { props, text, children }: Generated): void {
    const { id, "data-scope": scope, "data-part": part, ...others } = props;
    if (id !== undefined && element.id !== id) element.id = id as string;
    if (scope !== undefined) element.dataset["scope"] = scope as string;
    if (part !== undefined) element.dataset["part"] = part as string;
    this.#props.apply(element, others, true, false);
    if (children !== undefined) this.fill(element, children);
    else if (text !== undefined && element.textContent !== text) element.textContent = text;
  }
}
