import { applyUpdates } from "@harpy/reactive";

/** Updates that belong together, on the side that causes them. */
interface Group {
  readonly id: string;
  /** Lets a sender announce the group once before its first message, and close it at the end. */
  join(sender: object, open: () => void, close: () => void): void;
}

let current: Group | null = null;

/**
 * Shows everything that `action` changes in one frame, also in other features
 * that it sends messages to. Only what those change right away counts, not what
 * they do later, for example after waiting for a database.
 */
export function batch(action: () => void): void {
  // Inside another group, everything belongs to that one.
  if (current !== null) return action();
  const joined = new Map<object, () => void>();
  const id = crypto.randomUUID();
  const join: Group["join"] = (sender, open, close) => {
    if (joined.has(sender)) return;
    joined.set(sender, close);
    open();
  };
  try {
    runInGroup({ id, join }, () => {
      action();
      // The sender's own changes have to leave before the group closes.
      if (joined.size > 0) applyUpdates();
    });
  } finally {
    for (const close of joined.values()) close();
  }
}

/** Handles a message as part of the group it was sent in, so that messages it causes belong to it too. */
export function continueGroup(id: string | undefined, action: () => void): void {
  if (id === undefined) return action();
  runInGroup({ id, join: () => {} }, action);
}

export function currentGroup(): Group | null {
  return current;
}

function runInGroup(group: Group, action: () => void): void {
  const outer = current;
  current = group;
  try {
    action();
  } finally {
    current = outer;
  }
}
