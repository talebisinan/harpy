import type { PagedRepository } from "@harpy/harpy";
import { z } from "zod";

export const Word = z.object({ id: z.number(), text: z.string() });
export type Word = z.infer<typeof Word>;

export const WordQuery = z.object({ search: z.string().optional() });

/** A database that the tests can slow down, break and listen to. */
export class Words implements PagedRepository<Word, { search?: string }> {
  readonly #all: Word[];
  readonly loads: number[] = [];
  delay = 0;
  isDown = false;

  constructor(count: number) {
    this.#all = Array.from({ length: count }, (_, id) => ({ id, text: `word ${id}` }));
  }

  async load({ search = "", offset, limit }: { search?: string; offset: number; limit: number }) {
    this.loads.push(offset);
    await this.#answer();
    return this.#find(search).slice(offset, offset + limit);
  }

  async count({ search = "" }: { search?: string }) {
    await this.#answer();
    return this.#find(search).length;
  }

  async get(id: number) {
    await this.#answer();
    return this.#all.find(word => word.id === id);
  }

  async save(word: Word) {
    const index = this.#all.findIndex(({ id }) => id === word.id);
    this.#all[index === -1 ? this.#all.length : index] = word;
  }

  async delete(id: number) {
    this.#all.splice(this.#all.findIndex(word => word.id === id), 1);
  }

  #find(search: string): readonly Word[] {
    return this.#all.filter(({ text }) => text.includes(search));
  }

  async #answer(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, this.delay));
    if (this.isDown) throw new Error("The database is down");
  }
}

export const serverWords = new Words(20_000);
export const failingWords = new Words(500);
