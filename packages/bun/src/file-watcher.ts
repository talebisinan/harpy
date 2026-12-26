import { watch, type FSWatcher } from "node:fs";
import { join } from "node:path";
import { foldersIn } from "./files.ts";

/** Files that can be code, and names without an ending, which can be new folders. */
const RELEVANT = /(\.([cm]?[jt]sx?|css|html|json)|^[^.]+)$/;
/** Saving one file can cause several events. */
const SETTLED_AFTER_MS = 10;

/** Watches the code of an app: its folder, without installed packages, and other folders it takes code from. */
export class FileWatcher {
  readonly #directory: string;
  readonly #onChange: (paths: readonly string[]) => void;
  readonly #changed = new Set<string>();
  readonly #watched = new Map<string, FSWatcher>();
  #others: readonly string[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;
  #isClosed = false;

  constructor(directory: string, onChange: (paths: readonly string[]) => void) {
    this.#directory = directory;
    this.#onChange = onChange;
  }

  /** Also watches these folders, but not what is inside of them. */
  include(folders: readonly string[]): void {
    this.#others = folders;
  }

  /** Finds folders that are new or gone. */
  async refresh(): Promise<void> {
    const folders = new Set([...(await foldersIn(this.#directory)), ...this.#others]);
    if (this.#isClosed) return;
    const isFirst = this.#watched.size === 0;
    const added = [...folders].filter(folder => !this.#watched.has(folder));
    for (const [folder, watcher] of this.#watched) if (!folders.has(folder)) this.#leave(folder, watcher);
    for (const folder of added) {
      this.#watch(folder);
      // Something could have been saved in there before anybody watched.
      if (!isFirst) this.#noticeChange(folder);
    }
  }

  close(): void {
    this.#isClosed = true;
    clearTimeout(this.#timer);
    for (const [folder, watcher] of this.#watched) this.#leave(folder, watcher);
  }

  #watch(folder: string): void {
    const watcher = watch(folder, (_, name) => {
      if (name === null || RELEVANT.test(name)) this.#noticeChange(join(folder, name ?? ""));
    });
    // The folder can disappear.
    watcher.on("error", () => this.#leave(folder, watcher));
    this.#watched.set(folder, watcher);
  }

  #leave(folder: string, watcher: FSWatcher): void {
    watcher.close();
    this.#watched.delete(folder);
  }

  #noticeChange(path: string): void {
    this.#changed.add(path);
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      const paths = [...this.#changed];
      this.#changed.clear();
      this.#onChange(paths);
    }, SETTLED_AFTER_MS);
  }
}
