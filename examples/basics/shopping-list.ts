export interface Item {
  readonly id: number;
  readonly name: string;
  readonly quantity: number;
}

/** An immutable list. Every change returns a new one. */
export class ShoppingList {
  private constructor(
    readonly items: readonly Item[],
    private readonly nextId: number,
  ) {}

  static of(...names: string[]): ShoppingList {
    return names.reduce((list, name) => list.add(name), new ShoppingList([], 1));
  }

  get totalQuantity(): number {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  add(name: string): ShoppingList {
    return new ShoppingList([...this.items, { id: this.nextId, name, quantity: 1 }], this.nextId + 1);
  }

  remove(id: number): ShoppingList {
    return this.with(this.items.filter(item => item.id !== id));
  }

  increase(id: number): ShoppingList {
    return this.with(this.items.map(item => (item.id === id ? { ...item, quantity: item.quantity + 1 } : item)));
  }

  reverse(): ShoppingList {
    return this.with(this.items.toReversed());
  }

  private with(items: readonly Item[]): ShoppingList {
    return new ShoppingList(items, this.nextId);
  }
}
