const ADJECTIVES = ["pretty", "large", "big", "small", "tall", "short", "long", "handsome", "plain", "quaint", "clean", "elegant", "easy", "angry", "crazy", "helpful", "mushy", "odd", "unsightly", "adorable", "important", "inexpensive", "cheap", "expensive", "fancy"];
const COLOURS = ["red", "yellow", "blue", "green", "pink", "brown", "purple", "brown", "white", "black", "orange"];
const NOUNS = ["table", "chair", "house", "bbq", "desk", "car", "pony", "cookie", "sandwich", "burger", "pizza", "mouse", "keyboard"];

export interface Row {
  readonly id: number;
  readonly label: string;
}

let nextId = 1;

// The benchmark's own way of picking words, kept so that results compare.
const pick = (words: readonly string[]): string => words[Math.round(Math.random() * 1000) % words.length]!;

export function buildRows(count: number): Row[] {
  return Array.from({ length: count }, () => ({
    id: nextId++,
    label: `${pick(ADJECTIVES)} ${pick(COLOURS)} ${pick(NOUNS)}`,
  }));
}
