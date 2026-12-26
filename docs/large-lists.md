# Rendering large lists

`<VirtualList>` shows thousands of rows, and updates the visible ones first when the data changes. Give it an array, and give it another array when the data changes:

```tsx
export const Orders = defineFeature("orders")
  .state([] as readonly Order[])
  .action("replaceAll", { description: "Show these orders instead", inputSchema: z.array(Order) }, (_, orders) => orders)
  .render(({ state }) => (
    <VirtualList each={state}>
      {order => <div class="order"><b>{order().name}</b> {order().price}</div>}
    </VirtualList>
  ));
```

What is on screen changes first, and the other rows follow without blocking the page.

Up to 10,000 rows all exist in the page, so find-in-page and screen readers reach every one. In a longer list, in any table, and in a list that is [loaded page by page](lists.md#loading-a-page-at-a-time), only the rows near the screen exist. That keeps memory low, with these effects:

- **Find-in-page** finds only nearby rows. Offer a search that filters the array instead.
- **Screen readers** need the size and position from you: `aria-rowcount` on the table, and `aria-rowindex={() => index() + 1}` on each row, where `index` is the second parameter of the row function.
- **Agents** that use the feature's `read` or messages still get everything. An agent that looks at the page itself sees only nearby rows.
- **Typed text and focus** in a row are gone once it is scrolled away.

| | `<For key>` | `<VirtualList>` |
| --- | --- | --- |
| New data | Rows follow their item | Rows stay where they are and show the new item |
| Focus, typed text, `createState` in a row | Move with the item | Stay at the position |
| Good for | Lists people edit or reorder | Large amounts of data to look at |

- In a table, put it directly inside `<table>`. It makes the `<tbody>` elements itself. Use `table-layout: fixed`, or columns may change width while scrolling.
- Elsewhere, rows sit in groups of 50, each in a `<div>`, so it does not fit inside `<ul>`. Do not style rows with `:nth-child` across groups.
- Browsers limit how tall a page can be. In Chrome, that is about 1.4 million rows of 24 pixels.
- Until everything has arrived, a moment after the change, rows off screen still hold old data.
- Rows of similar height keep the scrollbar steady.

`bun benchmarks/replace-all/measure.ts` measures the time from a click until the new data is on screen.
