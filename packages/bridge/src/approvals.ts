import type { Answer, ApprovalRequest } from "@harpy/protocol";

interface Question {
  readonly key: string;
  readonly request: ApprovalRequest;
  readonly answer: (answer: Answer) => void;
}

/** Shows what agents want to do, one request at a time, and collects the person's answers. */
export class Approvals {
  readonly #waiting: Question[] = [];
  #open: { readonly question: Question; readonly dialog: HTMLDialogElement } | null = null;

  ask(question: Question): void {
    this.#waiting.push(question);
    this.#showNext();
  }

  /** Takes back the questions whose key matches, without an answer. */
  withdraw(matches: (key: string) => boolean): void {
    for (let index = this.#waiting.length - 1; index >= 0; index--) {
      if (matches(this.#waiting[index]!.key)) this.#waiting.splice(index, 1);
    }
    if (this.#open !== null && matches(this.#open.question.key)) this.#close();
  }

  #showNext(): void {
    if (this.#open !== null) return;
    const question = this.#waiting.shift();
    if (question === undefined) return;
    const settle = (answer: Answer) => {
      this.#close();
      question.answer(answer);
    };
    const dialog = createDialog(question.request, settle);
    this.#open = { question, dialog };
    document.body.append(dialog);
    dialog.showModal();
  }

  #close(): void {
    this.#open?.dialog.remove();
    this.#open = null;
    this.#showNext();
  }
}

function createDialog({ feature, agent, actions }: ApprovalRequest, settle: (answer: Answer) => void): HTMLDialogElement {
  const dialog = element("dialog", "", { class: "harpy-approval", "aria-label": "An agent asks for permission" });
  const list = element("ul");
  for (const { description, payload } of actions) {
    const item = element("li", description);
    if (payload !== undefined) item.append(element("pre", JSON.stringify(payload, null, 2)));
    list.append(item);
  }
  // The safe answer comes first, so that it has the focus when the dialog opens.
  const deny = element("button", "Don't allow", { type: "button" });
  const allow = element("button", "Allow", { type: "button" });
  deny.onclick = () => settle("denied");
  // Scripts, such as an agent's browser extension, must not press this.
  allow.onclick = event => { if (event.isTrusted) settle("allowed"); };
  dialog.oncancel = event => {
    event.preventDefault();
    settle("denied");
  };
  dialog.append(element("p", `The agent "${agent}" wants to change "${feature}":`), list, deny, allow);
  return dialog;
}

/** Sets text as text, because agents write some of it. */
function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  text = "",
  attributes: Readonly<Record<string, string>> = {},
): HTMLElementTagNameMap[Tag] {
  const created = document.createElement(tag);
  created.textContent = text;
  for (const [name, value] of Object.entries(attributes)) created.setAttribute(name, value);
  return created;
}
