import { createMachine } from "@zag-js/core";
import { toast as toastDefinition, toastRegion as regionDefinition } from "../../definitions.ts";
import { whenExitEnds } from "../animations.ts";
import type { Props } from "../behavior.ts";
import { defineHost } from "../host.ts";

const DEFAULT_DURATION_MS = 5000;

const machine = createMachine<any>({
  props: ({ props }) => ({ duration: DEFAULT_DURATION_MS, defaultOpen: true, ...props }),
  initialState: ({ prop }) => (prop("defaultOpen") ? "open" : "closed"),
  refs: ({ prop }) => ({ remaining: prop("duration") }),
  states: {
    open: {
      effects: ["countDown"],
      on: { PAUSE: { target: "paused" }, CLOSE: { target: "closed" } },
    },
    paused: {
      on: { RESUME: { target: "open" }, CLOSE: { target: "closed" } },
    },
    closed: {
      entry: ["leave"],
      on: { OPEN: { target: "open", actions: ["startOver"] } },
    },
  },
  implementations: {
    effects: {
      countDown({ refs, send }) {
        const remaining = refs.get("remaining") as number;
        if (remaining <= 0) return undefined;
        const startedAt = performance.now();
        const timer = setTimeout(() => send({ type: "CLOSE" }), remaining);
        return () => {
          clearTimeout(timer);
          refs.set("remaining", Math.max(1, remaining - (performance.now() - startedAt)));
        };
      },
    },
    actions: {
      startOver: ({ refs, prop }) => refs.set("remaining", prop("duration")),
      /** The feature usually removes the toast in response, so it hears of it only after the animation. */
      leave({ scope, prop }) {
        requestAnimationFrame(() => {
          const root = scope.getById(rootId(scope)) as HTMLElement | null;
          if (root !== null) whenExitEnds(root, () => prop("onOpenChange")?.({ open: false }));
        });
      },
    },
  },
});

const rootId = (scope: { id?: string | undefined }) => `${scope.id}:toast`;

function connect({ prop, scope, send, state }: any): Record<string, any> {
  const isOpen = !state.matches("closed");
  const label = `${scope.id}:title`;
  const close = () => send({ type: "CLOSE" });
  return {
    open: isOpen,
    setOpen: (open: boolean) => send({ type: open ? "OPEN" : "CLOSE" }),
    getRootProps: (): Props => ({
      id: rootId(scope),
      role: prop("type") === "error" ? "alert" : "status",
      "aria-atomic": "true",
      "aria-labelledby": scope.getById(label) === null ? undefined : label,
      "data-state": isOpen ? "open" : "closed",
      "data-type": prop("type"),
      hidden: !isOpen,
      onpointerenter: () => send({ type: "PAUSE" }),
      onpointerleave: () => send({ type: "RESUME" }),
      onfocusin: () => send({ type: "PAUSE" }),
      onfocusout: () => send({ type: "RESUME" }),
      onkeydown: (event: KeyboardEvent) => { if (event.key === "Escape") close(); },
    }),
    getTitleProps: (): Props => ({ id: label }),
    getDescriptionProps: (): Props => ({}),
    getActionTriggerProps: (): Props => ({ type: "button", onclick: close }),
    getCloseTriggerProps: (): Props => ({ type: "button", onclick: close }),
  };
}

defineHost({ definition: toastDefinition, machine, connect });

const regionMachine = createMachine<any>({ initialState: () => "idle", states: { idle: {} } });

defineHost({
  definition: regionDefinition,
  machine: regionMachine,
  connect: ({ prop }: any) => ({
    getRootProps: (): Props => ({ role: "region", "aria-label": prop("label") ?? "Notifications", "aria-live": "polite" }),
  }),
  /** Whatever opened last is on top, so a new toast has to open its region again. */
  connected: host => {
    const region = host.partsNamed("root")[0]!;
    new MutationObserver(records => {
      if (!records.some(({ addedNodes }) => addedNodes.length > 0)) return;
      region.hidePopover();
      region.showPopover();
    }).observe(region, { childList: true });
  },
});
