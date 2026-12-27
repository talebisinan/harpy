/** Written by build.ts from the folder of examples. */
declare module "harpy:examples" {
  import type { Component } from "@harpy/harpy";

  export interface PartToStyle {
    readonly name: string;
    readonly selector: string;
    /** Attributes and variables, with what they mean. */
    readonly states: readonly (readonly [name: string, meaning: string])[];
  }
  /** A prop of Root. */
  export interface Option {
    readonly name: string;
    readonly type: string;
    readonly meaning: string;
    /** What it is if nobody sets it, or "" if nothing says so. */
    readonly initially: string;
  }
  export interface Entry {
    /** The name of its file, which is also its address on the page. */
    readonly id: string;
    readonly title: string;
    readonly summary: string;
    readonly examples: readonly { readonly Example: Component; readonly code: string }[];
    readonly parts: readonly PartToStyle[];
    /** Empty for plain elements, whose options are the attributes of their parts. */
    readonly options: readonly Option[];
  }
  export const groups: readonly { readonly name: string; readonly entries: readonly Entry[] }[];
  export const variables: readonly { readonly name: string; readonly value: string }[];
}
