import type { EventSnapshot, FormFields } from "@harpy/protocol";

export function snapshotEvent(event: Event, target: Node): EventSnapshot {
  return { type: event.type, ...targetState(target, event), ...inputState(event) };
}

function targetState(target: Node, event: Event): Partial<EventSnapshot> {
  if (target instanceof HTMLInputElement) return { value: target.value, checked: target.checked };
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return { value: target.value };
  }
  if (target instanceof HTMLFormElement && event instanceof SubmitEvent) return { formData: fieldsOf(target, event) };
  return {};
}

function fieldsOf(form: HTMLFormElement, { submitter }: SubmitEvent): FormFields {
  const fields: Record<string, string | string[]> = Object.create(null);
  for (const [name, value] of new FormData(form, submitter)) {
    if (typeof value !== "string") continue;
    const before = fields[name];
    fields[name] = before === undefined ? value : [before, value].flat();
  }
  return fields as Record<string, string | string[]> & FormFields;
}

function inputState(event: Event): Partial<EventSnapshot> {
  if (event instanceof CustomEvent) return customState(event);
  if (event instanceof MouseEvent) {
    const { button, clientX, clientY } = event;
    return { button, clientX, clientY, ...modifiers(event) };
  }
  if (event instanceof KeyboardEvent) return { key: event.key, ...modifiers(event), ...composing(event) };
  if (event instanceof InputEvent) return composing(event);
  return {};
}

/** Only what survives as JSON, because the handler may run in another thread or on a server. */
function customState({ detail }: CustomEvent<unknown>): Partial<EventSnapshot> {
  if (detail === null || detail === undefined) return {};
  try {
    return { detail: JSON.parse(JSON.stringify(detail)) as unknown };
  } catch {
    return {};
  }
}

function composing({ isComposing }: KeyboardEvent | InputEvent): Partial<EventSnapshot> {
  return isComposing ? { isComposing } : {};
}

function modifiers({ altKey, ctrlKey, metaKey, shiftKey }: MouseEvent | KeyboardEvent) {
  return { altKey, ctrlKey, metaKey, shiftKey };
}
