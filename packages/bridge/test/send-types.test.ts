import { expect, test } from "bun:test";
import type { FormFields } from "@harpy/protocol";
import { z } from "zod";
import { defineFeature, type Send } from "../src/index.ts";

const Accounts = defineFeature("accounts")
  .action("create", { description: "Create", inputSchema: z.object({ email: z.string() }) })
  .after("create", () => {});

test("a payload has to match, unless it comes from a form", () => {
  const send = (() => {}) as unknown as Send;
  const formData = { email: "a" } as unknown as FormFields;
  void send(Accounts, "create", { email: "a" });
  void send(Accounts, "create", formData);
  // @ts-expect-error The field is misspelled.
  void send(Accounts, "create", { mail: "a" });
  expect(Accounts.name).toBe("accounts");
});
