import {
  blockOf,
  FIRST_FREE_BLOCK,
  NEAR_SCREEN,
  NO_NODE,
  nodeIn,
  PatchWriter,
  ROOT_NODE,
  slotOf,
  type EventMessage,
  type Namespace,
  type NodeId,
  type PatchBatch,
  type PatchHandler,
} from "@harpy/protocol";
import {
  currentErrorHandler, effect, handleError, Memory, onSettled, remember, Scope, untracked, Watcher, withErrorHandler, type Owned,
} from "@harpy/reactive";
import { writeAttribute } from "./attributes.ts";
import { RowGroups, RowHeights, type GroupRenderer, type GroupSpace } from "./virtual-list.ts";
import { KeyedList, Row, type RowRenderer } from "./keyed-list.ts";
import type { Child, ComponentNode, ElementNode, EventHandler, GuardedNode, JsxNode, KeptNode, ListNode, PreparedNode, VirtualListNode } from "./nodes.ts";
import { isSource, rowsOf } from "./row-source.ts";
import { nodesIn, type Region, type Span } from "./spans.ts";
import { assertRenderable, asWritten, isNothing, isPrepared, HoleValues, Site, type EventHole, type Hole, type LiveChildHole, type Plan } from "./templates.ts";

/** Where new nodes go. */
interface Place {
  readonly parent: NodeId;
  readonly before: NodeId;
  /** What `parent` is, as far as it is known. */
  readonly tag: string;
  readonly namespace: Namespace;
  /** Whether `before` marks the end of this content for good, so that it needs no marker of its own. */
  readonly bounded: boolean;
  /** Whether the content is all there is in `parent`. */
  readonly alone: boolean;
}

export interface View {
  /** Returns what the handler does, which is a promise if it goes on later. */
  dispatch(message: EventMessage): unknown;
  /** Stops all updates and removes the view's nodes. */
  dispose(): void;
}

/**
 * Turns JSX into patches and hands them on in batches. It never touches the
 * DOM, so it works the same in a worker and on a server. `whenComplete` can put off
 * a commit until the view has everything it needs. Then all changes until then are in one batch.
 */
export function render(
  create: () => Child, commit: (batch: PatchBatch) => void, whenComplete: (action: () => void) => void = action => action(),
): View {
  const writer = new PatchWriter();
  let pending = false;
  const changed = () => {
    if (pending) return;
    pending = true;
    onSettled(() => {
      pending = false;
      whenComplete(() => {
        if (!writer.isEmpty) commit(writer.take());
      });
    });
  };
  try {
    return new Renderer(create, writer, changed);
  } catch (error) {
    // Nobody should see half a view.
    writer.take();
    throw error;
  }
}

/** Like `render`, for a page that applies patches right here. Skips packing them only to unpack them again. */
export function renderInto(create: () => Child, patches: PatchHandler): View {
  return new Renderer(create, patches, () => {});
}

const NO_SPANS: readonly Span[] = [];

class Renderer implements View {
  readonly patches: PatchHandler;
  /** Has to be called after writing patches. */
  readonly changed: () => void;
  /** The copies that listen to events, by block. */
  readonly #listening = new Map<number, ListeningCopy>();
  readonly #scope = new Scope(null);
  readonly #spans: readonly Span[];
  #nextBlock = FIRST_FREE_BLOCK;
  readonly #spareValues: HoleValues[] = [];
  #nextKept = 1;
  #nextTemplate = 1;
  readonly #createTemplateId = () => this.#nextTemplate++;

  constructor(create: () => Child, patches: PatchHandler, changed: () => void) {
    this.patches = patches;
    this.changed = changed;
    const place: Place = { parent: ROOT_NODE, before: NO_NODE, tag: "", namespace: "html", bounded: false, alone: false };
    try {
      this.#spans = this.#scope.run(() => untracked(() => this.render(create(), place, new Site())));
    } catch (error) {
      this.#scope.dispose();
      throw error;
    }
    this.changed();
  }

  dispatch({ node, event }: EventMessage): unknown {
    // The handler is gone when its node was removed while the event was on its way.
    return this.#listening.get(blockOf(node))?.handlerFor(slotOf(node), event.type)?.(event);
  }

  dispose(): void {
    this.#scope.dispose();
    this.remove(this.#spans);
    this.changed();
  }

  render(child: Child, place: Place, site: Site): readonly Span[] {
    if (isNothing(child)) return [];
    if (typeof child === "function") {
      const live = new LiveChild(this, child, this.#renderText("", place), { place, site });
      live.start();
      return [live];
    }
    if (Array.isArray(child)) {
      const each = { ...place, bounded: false, alone: false };
      return child.flatMap(item => this.render(item, each, site));
    }
    if (typeof child === "object") return this.#renderNode(child as JsxNode, place, site);
    return [this.#renderText(String(child), place)];
  }

  /** A node that fails shows nothing, so that everything around it stays complete until a handler replaces it. */
  #renderNode(node: JsxNode, place: Place, site: Site): readonly Span[] {
    try {
      return this.#createNode(node, place, site);
    } catch (error) {
      handleError(error);
      return [];
    }
  }

  #createNode(node: JsxNode, place: Place, site: Site): readonly Span[] {
    switch (node.kind) {
      case "element":
        return [this.#renderElement(node, place, site)];
      case "prepared":
        // With another prepared element inside, both go into one template, as if neither was prepared.
        if (node.values.some(isPrepared)) return [this.#renderElement(asWritten(node), place, site)];
        return [this.#renderPrepared(node, place, site)];
      case "component":
        return this.#renderComponent(node, place, site);
      case "kept":
        return [this.#renderKept(node, place, site)];
      case "guarded":
        return this.#renderGuarded(node, place, site);
      case "list":
        return [this.#renderList(node, place, site)];
      case "virtualList":
        return [this.#renderVirtualList(node, place, site)];
      default:
        assertRenderable(node);
        return [];
    }
  }

  #renderComponent({ component, props }: ComponentNode, place: Place, site: Site): readonly Span[] {
    const create = () => this.render(component(props), place, site);
    return Memory.current === null ? create() : Memory.current.part(component).run(create);
  }

  #renderKept({ memory, content }: KeptNode, place: Place, site: Site): Region {
    return memory.run(() => {
      const kept = remember("id", () => this.#nextKept++);
      const spans = this.render(content, { ...place, bounded: false, alone: false }, site);
      this.patches.restore(kept);
      return new KeptContent(kept, spans);
    });
  }

  #renderGuarded({ content, onError }: GuardedNode, place: Place, site: Site): readonly Span[] {
    return withErrorHandler(onError, () => this.render(content, place, site));
  }

  #renderText(text: string, { parent, before }: Place): NodeId {
    const id = nodeIn(this.#nextBlock++);
    this.patches.createText(id, text);
    this.patches.insert(parent, id, before);
    return id;
  }

  #renderElement(node: ElementNode, place: Place, site: Site): NodeId {
    // Content inside this element needs values of its own while these are in use.
    const values = this.#spareValues.pop() ?? new HoleValues();
    const plan = site.planFor(node, place.namespace, values, this.patches, this.#createTemplateId);
    const { holes, events } = plan;
    const block = this.#createCopy(plan);
    for (let i = 0; i < holes.length; i++) this.#fill(holes[i]!, block, values.at(i));
    if (events.length > 0) {
      const handlers = new Array<EventHandler>(events.length);
      for (let i = 0; i < events.length; i++) handlers[i] = values.at(events[i]!.value) as EventHandler;
      Scope.current!.own(new ListeningCopy(this.#listening, block, events, handlers));
    }
    values.clear();
    this.#spareValues.push(values);
    this.patches.insert(place.parent, nodeIn(block), place.before);
    return nodeIn(block);
  }

  #renderPrepared(node: PreparedNode, place: Place, site: Site): NodeId {
    const plan = site.planForPrepared(node, place.namespace, this.patches, this.#createTemplateId);
    const { events, filled } = plan;
    const { values } = node;
    const block = this.#createCopy(plan);
    for (let i = 0; i < filled.length; i++) this.#fill(filled[i]!, block, values[filled[i]!.value]);
    if (events.length > 0) {
      const handlers = new Array<EventHandler>(events.length);
      for (let i = 0; i < events.length; i++) handlers[i] = values[events[i]!.value] as EventHandler;
      Scope.current!.own(new ListeningCopy(this.#listening, block, events, handlers));
    }
    this.patches.insert(place.parent, nodeIn(block), place.before);
    return nodeIn(block);
  }

  #createCopy({ template, movesSlots }: Plan): number {
    // With the same id as before, the page finds what it noted down.
    const block = Memory.current === null ? this.#nextBlock++ : remember("block", () => this.#nextBlock++);
    this.patches.createCopy(nodeIn(block), template);
    if (movesSlots) this.patches.keepSlots(nodeIn(block));
    return block;
  }

  #fill(hole: Hole, block: number, value: unknown): void {
    switch (hole.kind) {
      case "text":
        return this.patches.setText(nodeIn(block, hole.slot), String(value));
      case "attribute":
        if (value !== null && value !== undefined) writeAttribute(this.patches, nodeIn(block, hole.slot), hole.name, value);
        return;
      case "liveAttribute":
        return new LiveAttribute(this, nodeIn(block, hole.slot), hole.name, value as () => unknown).start();
      case "liveChild":
        return new LiveChild(this, value as () => Child, nodeIn(block, hole.slot), hole).start();
      case "fixed":
        return writeAttribute(this.patches, nodeIn(block, hole.slot), hole.name, hole.fixed);
      case "nested": {
        const { end, alone, tag, namespace } = hole;
        const before = end === null ? NO_NODE : nodeIn(block, end);
        this.render(value as Child, { parent: nodeIn(block, hole.parent), before, tag, namespace, bounded: true, alone }, hole.site);
      }
    }
  }

  #renderList({ items, keyOf, renderRow }: ListNode, place: Place, site: Site): Region {
    const end = place.bounded ? place.before : this.#renderText("", place);
    const memory = Memory.current?.part(KeyedList) ?? null;
    let rowPlace: Place = { ...place, before: end, bounded: false, alone: false };
    const renderer: RowRenderer = {
      create: (row, before) => {
        if (rowPlace.before !== before) rowPlace = { ...rowPlace, before };
        this.#fillRow(row, renderRow, rowPlace, site, memory);
      },
      move: (row, before) => {
        for (const id of nodesIn(row.spans)) this.patches.insert(place.parent, id, before);
      },
      remove: (rows, areAll) => {
        for (const row of rows) {
          row.scope.dispose();
          memory?.forgetRow(row.key);
        }
        if (areAll && place.alone) this.patches.removeAll(place.parent, nodesIn(rows));
        else this.remove(rows);
      },
    };
    const list = new KeyedList(keyOf, renderer, end, !place.bounded);
    // Rows outlive a single run of the binding, so they end with whatever contains the list.
    Scope.current!.own(list);
    effect(() => {
      const values = items();
      untracked(() => list.update(values));
      // Some rows may have gone while the list was hidden.
      memory?.keepRows(new Set(values.map(keyOf)));
      this.changed();
    });
    return list;
  }

  #fillRow(row: Row, renderRow: ListNode["renderRow"], place: Place, site: Site, memory: Memory | null): void {
    const create = () => {
      try {
        return this.render(renderRow(() => row.readItem(), () => row.readIndex()), place, site);
      } catch (error) {
        handleError(error);
        return NO_SPANS;
      }
    };
    row.spans = row.scope.run(() => (memory === null ? create() : memory.row(row.key).run(create)));
  }

  #renderVirtualList({ items, renderRow }: VirtualListNode, place: Place, site: Site): Region {
    if (["tbody", "thead", "tfoot"].includes(place.tag)) {
      throw new Error("Put <VirtualList> directly inside <table>. It makes the <tbody> elements itself");
    }
    const isTable = place.tag === "table";
    const end = place.bounded ? place.before : this.#renderText("", place);
    const groupPlace: Place = { ...place, before: end, bounded: false, alone: false };
    const groupSite = new Site();
    const errorHandler = currentErrorHandler();
    const memory = Memory.current?.part(RowGroups) ?? null;
    const heights = remember("state", () => new RowHeights());
    const run = (action: () => void) => {
      withErrorHandler(errorHandler, () => untracked(action));
      this.changed();
    };
    const renderer: GroupRenderer = {
      run,
      keepsNearbyOnly: isTable,
      createGroup: (space, onNear, before) => {
        const scope = new Scope(null);
        const props = {
          style: () => (isTable ? tableGroupStyle(space()) : groupStyle(space())),
          [`on${NEAR_SCREEN}`]: (({ near = false, height = 0, visibleFrom = 0, visibleTo = 0 }) => run(() => onNear({ isNear: near, height, visibleFrom, visibleTo }))) satisfies EventHandler,
        };
        const node: ElementNode = { kind: "element", tag: isTable ? "tbody" : "div", props, manyChildren: false };
        const id = scope.run(() => this.#renderElement(node, before === null ? groupPlace : { ...groupPlace, before }, groupSite));
        return { id, dispose: () => scope.dispose() };
      },
      createRow: (group, value, position) => {
        const row = new Row(position, value, position);
        const rowPlace: Place = { ...place, parent: group, before: NO_NODE, tag: "", bounded: false, alone: false };
        this.#fillRow(row, renderRow, rowPlace, site, memory);
        return row;
      },
      removeGroup: group => this.patches.remove(group),
      removeRows: rows => {
        for (const row of rows) memory?.forgetRow(row.key);
        this.remove(rows);
      },
    };
    const list = new RowGroups(renderer, heights, place.bounded ? [] : [end]);
    Scope.current!.own(list);
    effect(() => {
      const values = items();
      const rows = rowsOf(values);
      if (isSource(rows)) rows.prepare();
      const { length } = values;
      untracked(() => list.update(rows, length));
      this.changed();
    });
    effect(() => {
      list.continue();
      this.changed();
    });
    return list;
  }

  remove(spans: readonly Span[]): void {
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i]!;
      if (typeof span === "number") this.patches.remove(span);
      else if (span instanceof KeptContent) for (const id of nodesIn(span.spans)) this.patches.park(span.kept, id);
      else this.remove(span.spans);
    }
  }
}

/** Content that the page takes notes about when it is hidden. */
class KeptContent implements Region {
  constructor(readonly kept: number, readonly spans: readonly Span[]) {}
}

/** Keeps one attribute in step with the values it is computed from. */
class LiveAttribute extends Watcher {
  readonly #renderer: Renderer;
  readonly #id: NodeId;
  readonly #name: string;
  readonly #read: () => unknown;
  #previous: unknown = null;

  constructor(renderer: Renderer, id: NodeId, name: string, read: () => unknown) {
    super();
    this.#renderer = renderer;
    this.#id = id;
    this.#name = name;
    this.#read = read;
  }

  protected override react(): void {
    const value = this.#read() ?? null;
    if (Object.is(value, this.#previous)) return;
    this.#previous = value;
    writeAttribute(this.#renderer.patches, this.#id, this.#name, value);
    this.#renderer.changed();
  }
}

/** Where live content goes: a hole in a template, or a place outside of any. */
type LivePosition = LiveChildHole | { readonly place: Place; readonly site: Site };

/** A spot whose content is a function. Text goes into `text`, and anything else before it. */
class LiveChild extends Watcher implements Region {
  readonly #renderer: Renderer;
  readonly #read: () => Child;
  readonly #text: NodeId;
  readonly #where: LivePosition;
  #shownText = "";
  #content = NO_SPANS;
  readonly #memory = Memory.current?.part(LiveChild) ?? null;
  #isNew = true;

  constructor(renderer: Renderer, read: () => Child, text: NodeId, where: LivePosition) {
    super();
    this.#renderer = renderer;
    this.#read = read;
    this.#text = text;
    this.#where = where;
  }

  get spans(): readonly Span[] {
    return [...this.#content, this.#text];
  }

  protected override react(): void {
    const value = resolve(this.#read);
    const text = textOf(value);
    const old = this.#content;
    // Only the first content can be one that was here before. Later ones start anew.
    if (!this.#isNew || text !== null) this.#memory?.forget();
    this.#isNew = false;
    this.#content = text !== null ? NO_SPANS : untracked(() => this.#renderContent(value));
    this.#renderer.remove(old);
    const newText = text ?? "";
    if (newText !== this.#shownText) this.#renderer.patches.setText(this.#text, newText);
    this.#shownText = newText;
    this.#renderer.changed();
  }

  #renderContent(value: Child): readonly Span[] {
    const create = () => this.#renderer.render(value, this.#contentPlace(), this.#where.site);
    return this.#memory === null ? create() : this.#memory.run(create);
  }

  #contentPlace(): Place {
    const where = this.#where;
    const inFrontOfText = { before: this.#text, bounded: true, alone: false };
    if ("place" in where) return { ...where.place, ...inFrontOfText };
    const block = blockOf(this.#text);
    this.#renderer.patches.keepSlots(nodeIn(block));
    return { parent: nodeIn(block, where.parent), tag: where.tag, namespace: where.namespace, ...inFrontOfText };
  }
}

/** Lets the browser skip the group while it is off screen. */
function groupStyle({ height, isEmpty }: GroupSpace): string {
  const style = `content-visibility: auto; contain-intrinsic-height: auto ${height}px`;
  return isEmpty ? `${style}; min-height: ${height}px` : style;
}

/** Table parts cannot be skipped and take no height without rows, so an empty one becomes a plain block. */
function tableGroupStyle({ height, isEmpty }: GroupSpace): string | null {
  return isEmpty ? `display: block; height: ${height}px` : null;
}

/** Finds the handlers of one copy until it is disposed. */
class ListeningCopy implements Owned {
  nextOwned: Owned | null = null;
  readonly #all: Map<number, ListeningCopy>;
  readonly #block: number;
  readonly #events: readonly EventHole[];
  readonly #handlers: readonly EventHandler[];

  constructor(
    all: Map<number, ListeningCopy>,
    block: number,
    events: readonly EventHole[],
    handlers: readonly EventHandler[],
  ) {
    this.#all = all;
    this.#block = block;
    this.#events = events;
    this.#handlers = handlers;
    all.set(block, this);
  }

  handlerFor(slot: number, type: string): EventHandler | undefined {
    return this.#handlers[this.#events.findIndex(hole => hole.slot === slot && hole.type === type)];
  }

  dispose(): void {
    this.#all.delete(this.#block);
  }
}

/** Unwraps functions that return functions, such as `() => condition() ? count : null`. */
function resolve(read: () => Child): Child {
  let value: Child = read;
  while (typeof value === "function") value = value();
  return value;
}

/** The text a value shows as, or null when it is more than text. */
function textOf(value: Child): string | null {
  if (isNothing(value)) return "";
  return typeof value === "object" || typeof value === "function" ? null : String(value);
}
