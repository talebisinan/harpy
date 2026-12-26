import { defineFeature, runOn } from "@harpy/harpy";
import { failingWords, Word } from "./words.ts";

export const Both = runOn.both(
  defineFeature("both").route("/both").schema(Word).repository(failingWords).render(() => <p>Never shows</p>),
);
