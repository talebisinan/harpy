import { onSettled, untracked, StateNode, type Owned } from "@harpy/reactive";
import type { NodeId } from "@harpy/protocol";
import type { Row } from "./keyed-list.ts";
import { isSource, type Rows, type RowSource } from "./row-source.ts";
import type { Region, Span } from "./spans.ts";

/*
 * On a page with very many elements, layout and paint cost far more than the
 * script that writes the values. So rows sit in groups that the browser skips
 * while they are off screen, and new data goes to the groups on screen first.
 * The rest follows in short slices that leave the page free to react.
 *
 * Every row costs memory even when it is skipped. A huge list therefore keeps
 * only the rows near the screen, and its other groups are empty but as tall.
 *
 * Even empty groups are too many for a million rows. So a huge list also has
 * sections of many groups, and one far from the screen is a single empty element.
 */

/** Few enough to write at once, and enough to cover most screens with two groups. */
const ROWS_PER_GROUP = 50;
/** With a million rows, that is 200 sections, of which one or two are split into groups. */
const GROUPS_PER_SECTION = 100;
const ROWS_PER_SECTION = GROUPS_PER_SECTION * ROWS_PER_GROUP;
/** Used until the page has measured a real group. */
const ASSUMED_ROW_HEIGHT = 24;
/** About 150 MB with ten elements a row. From here on, only nearby rows exist. */
const MAX_ROWS_KEPT = 10_000;
const SLICE_MS = 5;
/** Lets the page paint what is on screen before the rest arrives. */
const HEAD_START_MS = 50;
const MAX_GROUPS_PER_SLICE = 40;

export interface GroupNode {
  readonly id: NodeId;
  dispose(): void;
}

/** Does the visible part of filling. */
export interface GroupRenderer {
  /** Whether the browser cannot skip rows here, as in a table, so that only nearby ones may exist. */
  readonly keepsNearbyOnly: boolean;
  /** Adds an empty group in front of the node `before`, or at the end. `onNear` hears when it comes near the screen or leaves. */
  createGroup(space: () => GroupSpace, onNear: (where: Whereabouts) => void, before: NodeId | null): GroupNode;
  /** Adds a row, which keeps its nodes and shows whatever item is at its position. */
  createRow(group: NodeId, value: unknown, position: number): Row;
  removeGroup(group: NodeId): void;
  removeRows(rows: readonly Row[]): void;
  /** Does something that did not start with an update of the page, such as showing rows that have just arrived. */
  run(action: () => void): void;
}

/** Where a group is, as the page last saw it. */
export interface Whereabouts {
  readonly isNear: boolean;
  /** 0 while it is only assumed. */
  readonly height: number;
  /** The part of it that is on the screen, from 0 at its start to 1 at its end. Both are 0 if it has just left. */
  readonly visibleFrom: number;
  readonly visibleTo: number;
}

/** The room a group takes when its rows are missing or skipped. */
export interface GroupSpace {
  readonly height: number;
  readonly isEmpty: boolean;
}

interface Group {
  readonly start: number;
  readonly node: GroupNode;
  /** How many rows it has when it is filled. */
  readonly size: StateNode<number>;
  readonly isEmpty: StateNode<boolean>;
  readonly rows: Row[];
  /** The version of the data that the rows show, or will show once they arrive. */
  version: number;
  /** Where its rows come from while it is near the screen, if they are not all in memory. */
  supply: Supply | null;
}

interface Supply {
  readonly list: object;
  readonly count: number;
  readonly end: () => void;
}

/** Groups that follow each other, or one empty element in place of all of them. */
interface Section {
  readonly start: number;
  /** How many rows it has. */
  readonly size: StateNode<number>;
  /** There while `groups` is empty. */
  placeholder: GroupNode | null;
  readonly groups: Group[];
}

/** What the page measured. A list that comes back needs it at once, or its scroll position would show other rows than before. */
export class RowHeights {
  readonly #average = new StateNode(ASSUMED_ROW_HEIGHT);
  readonly #sections: SectionHeights[] = [];
  #isMeasured = false;

  /** The height of a group with `size` rows, as far as it is known. */
  readGroup(index: number, size: number): number {
    const known = size === ROWS_PER_GROUP ? this.#sectionOf(index).read(index % GROUPS_PER_SECTION) : null;
    return known ?? size * this.#average.read();
  }

  /** The height of all groups in a section with `size` rows. */
  readSection(index: number, size: number): number {
    const { height, groups } = this.#section(index).total.read();
    return height + Math.max(size - groups * ROWS_PER_GROUP, 0) * this.#average.read();
  }

  /** Remembers real sizes, so that the scrollbar stays put when rows come and go. */
  measure(index: number, height: number): void {
    this.#sectionOf(index).write(index % GROUPS_PER_SECTION, height);
    if (this.#isMeasured) return;
    this.#isMeasured = true;
    this.#average.write(height / ROWS_PER_GROUP);
  }

  forgetFrom(index: number): void {
    const section = Math.floor(index / GROUPS_PER_SECTION);
    this.#sections.splice(section + 1);
    this.#sections[section]?.forgetFrom(index % GROUPS_PER_SECTION);
  }

  #sectionOf(group: number): SectionHeights {
    return this.#section(Math.floor(group / GROUPS_PER_SECTION));
  }

  #section(index: number): SectionHeights {
    return (this.#sections[index] ??= new SectionHeights());
  }
}

class SectionHeights {
  /** The height that each full group had last, or null while that is unknown. */
  readonly #groups: StateNode<number | null>[] = [];
  /** Of the groups with a known height. */
  readonly total = new StateNode({ height: 0, groups: 0 });

  read(index: number): number | null {
    return this.#group(index).read();
  }

  write(index: number, height: number): void {
    const group = this.#group(index);
    const old = group.peek();
    if (old === height) return;
    group.write(height);
    const total = this.total.peek();
    this.total.write({ height: total.height - (old ?? 0) + height, groups: total.groups + (old === null ? 1 : 0) });
  }

  forgetFrom(index: number): void {
    this.#groups.splice(index);
    const known = Object.values(this.#groups).flatMap(group => group.peek() ?? []);
    this.total.write({ height: known.reduce((sum, height) => sum + height, 0), groups: known.length });
  }

  #group(index: number): StateNode<number | null> {
    return (this.#groups[index] ??= new StateNode<number | null>(null));
  }
}

/** Shows a list by position: new data goes into the rows that are already there. */
export class RowGroups implements Region, Owned {
  nextOwned: Owned | null = null;
  readonly #renderer: GroupRenderer;
  readonly #ownEnd: readonly Span[];
  readonly #heights: RowHeights;
  readonly #sections: Section[] = [];
  readonly #near = new Set<Group>();
  /** Filled because they should be on the screen, before the page has said so. */
  #expected: readonly Group[] = [];
  /** Changes when it is time for the next slice. */
  readonly #turn = new StateNode(0);
  #rows: Rows = [];
  /** How many rows there are in all. */
  #count = 0;
  #version = 0;
  /** Whether the page is about to show another list, and not only more of the same one. */
  #isNew = false;
  /** Every group before this one is up to date. */
  #next = 0;
  #groupsPerSlice = 1;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(renderer: GroupRenderer, heights: RowHeights, ownEnd: readonly Span[]) {
    this.#renderer = renderer;
    this.#heights = heights;
    this.#ownEnd = ownEnd;
  }

  get spans(): readonly Span[] {
    return [...this.#sections.flatMap(({ placeholder, groups }) => (placeholder ? [placeholder.id] : groups.map(({ node }) => node.id))), ...this.#ownEnd];
  }

  dispose(): void {
    clearTimeout(this.#timer);
    for (const { placeholder, groups } of this.#sections) {
      placeholder?.dispose();
      for (const group of groups) this.#disposeGroup(group);
    }
  }

  forget(): void {
    this.#sections.length = 0;
    this.#near.clear();
    this.#expected = [];
    this.#rows = [];
  }

  get #keepsNearbyOnly(): boolean {
    return this.#renderer.keepsNearbyOnly || this.#isHuge || isSource(this.#rows);
  }

  get #isHuge(): boolean {
    return this.#count > MAX_ROWS_KEPT;
  }

  get #groupCount(): number {
    return Math.ceil(this.#count / ROWS_PER_GROUP);
  }

  /** Shows `count` rows: at once where the person is looking, and soon everywhere else. */
  update(rows: Rows, count: number): void {
    if (isSource(rows) && !(isSource(this.#rows) && this.#rows.list === rows.list)) this.#isNew = true;
    this.#rows = rows;
    this.#count = count;
    this.#version++;
    this.#next = 0;
    const wasScrolledPastEnd = this.#near.size > 0 && [...this.#near].every(group => group.start >= count);
    this.#resize();
    for (const group of this.#urgentGroups(wasScrolledPastEnd)) this.#fill(group);
    // Without a length, nothing was asked for yet.
    if (count > 0) this.#isNew = false;
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#scheduleSlice(HEAD_START_MS);
  }

  /** Fills some more groups. Has to run in a watcher, which it wakes when the next slice is due. */
  continue(): void {
    if (this.#turn.read() > 0) untracked(() => this.#fillSlice());
  }

  #fillSlice(): void {
    const start = performance.now();
    const count = this.#groupCount;
    let filled = 0;
    while (this.#next < count && filled < this.#groupsPerSlice) {
      const section = this.#sectionWith(this.#next)!;
      if (section.placeholder !== null) {
        this.#next += GROUPS_PER_SECTION;
        continue;
      }
      if (this.#bringUpToDate(section.groups[this.#next++ % GROUPS_PER_SECTION]!)) filled++;
      if (this.#next % GROUPS_PER_SECTION === 0 || this.#next === count) this.#closeIfFar(section);
    }
    // Most of the work happens in the watchers that the new items wake, so it is measured once they are done.
    onSettled(() => {
      const elapsed = Math.max(performance.now() - start, 0.1);
      const fitting = Math.floor((filled * SLICE_MS) / elapsed);
      this.#groupsPerSlice = Math.min(Math.max(fitting, 1), this.#groupsPerSlice * 2, MAX_GROUPS_PER_SLICE);
      this.#scheduleSlice();
    });
  }

  #scheduleSlice(delay = 0): void {
    if (this.#timer !== undefined || this.#next >= this.#groupCount) return;
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      this.#turn.write(this.#turn.peek() + 1);
    }, delay);
  }

  #urgentGroups(wasScrolledPastEnd: boolean): readonly Group[] {
    const count = this.#groupCount;
    // The browser scrolls back to the new end by itself.
    if (wasScrolledPastEnd) return this.#openGroups(Math.max(count - 2, 0), count);
    if (this.#near.size === 0) return this.#openGroups(0, Math.min(count, 2));
    const near = [...this.#near];
    // More rows may fit on the screen than there were before.
    const following = this.#groupAt(Math.max(...near.map(group => group.start)) / ROWS_PER_GROUP + 1);
    return following === undefined ? near : [...near, following];
  }

  #openGroups(from: number, to: number): readonly Group[] {
    return Array.from({ length: to - from }, (_, i) => {
      this.#open(this.#sectionWith(from + i)!);
      return this.#groupAt(from + i)!;
    });
  }

  /** Makes room for exactly as many rows as there are. */
  #resize(): void {
    const groupCount = this.#groupCount;
    this.#heights.forgetFrom(groupCount);
    for (const section of this.#sections.splice(Math.ceil(groupCount / GROUPS_PER_SECTION))) {
      this.#dropPlaceholder(section);
      this.#removeGroups(section.groups);
    }
    for (const section of this.#sections) {
      section.size.write(this.#rowsAfter(section.start, ROWS_PER_SECTION));
      if (section.placeholder !== null) {
        if (!this.#isHuge) this.#open(section);
        continue;
      }
      this.#removeGroups(section.groups.splice(groupCount - section.start / ROWS_PER_GROUP));
      for (const group of section.groups) group.size.write(this.#rowsAfter(group.start));
      const last = section.groups.at(-1);
      if (last !== undefined) this.#dropRows(last, last.size.peek());
      this.#addGroups(section, this.#nodeAfter(section));
    }
    while (this.#sections.length * GROUPS_PER_SECTION < groupCount) this.#addSection();
  }

  #addSection(): void {
    const start = this.#sections.length * ROWS_PER_SECTION;
    const size = this.#rowsAfter(start, ROWS_PER_SECTION);
    const section: Section = { start, size: new StateNode(size), placeholder: null, groups: [] };
    this.#sections.push(section);
    if (this.#isHuge) section.placeholder = this.#createPlaceholder(section, null);
    else this.#addGroups(section, null);
  }

  #createPlaceholder(section: Section, before: NodeId | null): GroupNode {
    const index = section.start / ROWS_PER_SECTION;
    const placeholder = this.#renderer.createGroup(
      () => ({ height: this.#heights.readSection(index, section.size.read()), isEmpty: true }),
      ({ isNear, visibleFrom, visibleTo }) => {
        // An event can arrive after the placeholder was removed.
        if (!isNear || section.placeholder !== placeholder) return;
        this.#open(section);
        this.#fillExpected(section, visibleFrom, visibleTo);
        // A quick scroll can pass a section before any of its groups was near.
        for (const other of this.#sections) if (Math.abs(other.start - section.start) > ROWS_PER_SECTION) this.#closeIfFar(other);
      },
      before,
    );
    return placeholder;
  }

  /** Fills what is on the screen before the page has asked for it, which saves the way there and back. */
  #fillExpected({ groups }: Section, visibleFrom: number, visibleTo: number): void {
    // The person may have scrolled on, and then nobody hears about those from last time any more.
    for (const group of this.#expected) {
      const isThere = this.#groupAt(group.start / ROWS_PER_GROUP) === group;
      if (isThere && !this.#near.has(group)) this.#empty(group);
    }
    this.#expected = visibleTo > visibleFrom ? groups.slice(Math.floor(visibleFrom * groups.length), Math.ceil(visibleTo * groups.length)) : [];
    for (const group of this.#expected) this.#fill(group);
  }

  /** Splits a section into its groups, which then find out which of them are near the screen. */
  #open(section: Section): void {
    if (section.placeholder === null) return;
    this.#addGroups(section, section.placeholder.id);
    this.#dropPlaceholder(section);
  }

  /** Puts one empty element in place of a section that nobody looks at. */
  #closeIfFar(section: Section): void {
    const { groups, placeholder } = section;
    if (!this.#isHuge || placeholder !== null || groups.some(group => group.rows.length > 0 || this.#near.has(group))) return;
    section.placeholder = this.#createPlaceholder(section, groups[0]!.node.id);
    this.#removeGroups(groups.splice(0));
  }

  #dropPlaceholder(section: Section): void {
    if (section.placeholder === null) return;
    section.placeholder.dispose();
    this.#renderer.removeGroup(section.placeholder.id);
    section.placeholder = null;
  }

  /** The node that comes after a section, or null at the end of the list. */
  #nodeAfter(section: Section): NodeId | null {
    const next = this.#sections[section.start / ROWS_PER_SECTION + 1];
    return next === undefined ? null : (next.placeholder ?? next.groups[0]!.node).id;
  }

  /** Adds the groups that a section does not have yet. */
  #addGroups(section: Section, before: NodeId | null): void {
    const { groups, size } = section;
    while (groups.length * ROWS_PER_GROUP < size.peek()) groups.push(this.#createGroup(section.start + groups.length * ROWS_PER_GROUP, before));
  }

  #createGroup(start: number, before: NodeId | null): Group {
    const size = new StateNode(this.#rowsAfter(start));
    const isEmpty = new StateNode(true);
    const node = this.#renderer.createGroup(
      () => ({ height: this.#heights.readGroup(start / ROWS_PER_GROUP, size.read()), isEmpty: isEmpty.read() }),
      where => this.#onNear(group, where),
      before,
    );
    const group: Group = { start, node, size, isEmpty, rows: [], version: 0, supply: null };
    return group;
  }

  #sectionWith(group: number): Section | undefined {
    return this.#sections[Math.floor(group / GROUPS_PER_SECTION)];
  }

  /** The group at an index, unless its section is not split into groups. */
  #groupAt(index: number): Group | undefined {
    return this.#sectionWith(index)?.groups[index % GROUPS_PER_SECTION];
  }

  /** How many rows there are from `start` on, up to `most`. */
  #rowsAfter(start: number, most = ROWS_PER_GROUP): number {
    return Math.min(most, this.#count - start);
  }

  #onNear(group: Group, { isNear, height }: Whereabouts): void {
    // An event can arrive after its group was removed.
    if (this.#groupAt(group.start / ROWS_PER_GROUP) !== group) return;
    if (height > 0 && group.rows.length === ROWS_PER_GROUP) this.#heights.measure(group.start / ROWS_PER_GROUP, height);
    if (isNear) {
      this.#near.add(group);
      this.#fill(group);
    } else {
      this.#near.delete(group);
      if (!this.#keepsNearbyOnly) return;
      this.#empty(group);
      this.#closeIfFar(this.#sectionWith(group.start / ROWS_PER_GROUP)!);
    }
  }

  /** Returns whether there was anything to do. */
  #bringUpToDate(group: Group): boolean {
    if (!this.#keepsNearbyOnly || this.#near.has(group)) return this.#fill(group);
    if (group.version === this.#version || group.rows.length === 0) return false;
    this.#empty(group);
    return true;
  }

  #empty(group: Group): void {
    group.version = 0;
    endSupply(group);
    this.#showRows(group, []);
  }

  /** Returns whether there was anything to do. */
  #fill(group: Group): boolean {
    if (group.version === this.#version) return false;
    group.version = this.#version;
    const count = this.#rowsAfter(group.start);
    if (isSource(this.#rows)) {
      this.#supply(group, this.#rows, count);
    } else {
      endSupply(group);
      this.#showRows(group, this.#rows.slice(group.start, group.start + count));
    }
    return true;
  }

  /** Shows the rows once they arrive. Until then, those from before stay. */
  #supply(group: Group, source: RowSource<unknown>, count: number): void {
    const old = group.supply;
    if (old?.list === source.list && old.count === count) return;
    const end = source.watch(group.start, count, rows => this.#renderer.run(() => this.#showRows(group, rows)), this.#isNew);
    group.supply = { list: source.list, count, end };
    // Only now, so that what both need is not thrown away in between.
    old?.end();
  }

  #showRows(group: Group, values: readonly unknown[]): void {
    const { start, rows } = group;
    group.isEmpty.write(values.length === 0);
    this.#dropRows(group, values.length);
    for (const [i, row] of rows.entries()) row.update(values[i], start + i);
    for (let i = rows.length; i < values.length; i++) rows.push(this.#renderer.createRow(group.node.id, values[i], start + i));
  }

  #dropRows({ rows }: Group, count: number): void {
    const extra = rows.splice(count);
    for (const row of extra) row.scope.dispose();
    this.#renderer.removeRows(extra);
  }

  #removeGroups(groups: readonly Group[]): void {
    for (const group of groups) {
      this.#near.delete(group);
      this.#disposeGroup(group);
      this.#renderer.removeGroup(group.node.id);
    }
  }

  #disposeGroup(group: Group): void {
    endSupply(group);
    for (const row of group.rows) row.scope.dispose();
    group.node.dispose();
  }
}

function endSupply(group: Group): void {
  group.supply?.end();
  group.supply = null;
}
