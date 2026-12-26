/** An event of Harpy's own: the target came near the screen or left it. */
export const NEAR_SCREEN = "nearscreen";

declare const fromForm: unique symbol;

/**
 * The fields of a form by name. Several fields with one name give a list, and
 * files are left out. The mark makes sure that only a form's own data can be
 * sent without matching the type of the message. Its schema still checks it.
 */
export type FormFields = Readonly<Record<string, string | readonly string[]>> & { readonly [fromForm]: true };

/**
 * The part of a DOM event that handlers receive. It is plain data because
 * handlers will run in a worker, where the real event does not exist.
 */
export interface EventSnapshot {
  readonly type: string;
  readonly value?: string;
  readonly checked?: boolean;
  readonly key?: string;
  readonly button?: number;
  readonly clientX?: number;
  readonly clientY?: number;
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
  /** True while text is being put together, as when typing Chinese, Japanese or Korean. An Enter then only confirms it. */
  readonly isComposing?: boolean;
  /** The fields of a form when it is submitted. */
  readonly formData?: FormFields;
  /** What a custom event carries, as JSON data. */
  readonly detail?: unknown;
  /** For `NEAR_SCREEN`: whether the target is on screen or close to it, and how tall it is. */
  readonly near?: boolean;
  readonly height?: number;
  /** Which part of it is on the screen when it comes near, from 0 at its start to 1 at its end. */
  readonly visibleFrom?: number;
  readonly visibleTo?: number;
}

export interface SubmitSnapshot extends EventSnapshot {
  readonly formData: FormFields;
}

export interface EventMessage {
  readonly node: number;
  readonly event: EventSnapshot;
  /** Counts up per view, so that a commit can say which events it already includes. */
  readonly number: number;
}
