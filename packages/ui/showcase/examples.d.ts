/** Written by build.ts from the folder of examples. */
declare module "harpy:examples" {
  import type { Component } from "@harpy/harpy";

  export interface PartToStyle {
    readonly name: string;
    readonly selector: string;
    /** Attributes and variables, with what they mean. */
    readonly states: readonly (readonly [name: string, meaning: string])[];
  }
  export interface Entry {
    /** The name of its file, which is also its address on the page. */
    readonly id: string;
    readonly title: string;
    readonly summary: string;
    readonly examples: readonly { readonly Example: Component; readonly code: string }[];
    readonly parts: readonly PartToStyle[];
  }
  export const groups: readonly { readonly name: string; readonly entries: readonly Entry[] }[];
  export const variables: readonly { readonly name: string; readonly value: string }[];
}
