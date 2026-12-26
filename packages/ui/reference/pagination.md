# Pagination

Moves through the pages of a long list. List fills itself with an Item per page and an Ellipsis where pages are left out.

Page code: `@harpy/ui/page/pagination`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Pagination } from "@harpy/ui";

export default () => {
  const page = createState(1);
  return (
    <>
      <Pagination.Root aria-label="Results" count={200} pageSize={10} page={page} onPageChange={details => page.set(details.page)}>
        <Pagination.PrevTrigger>Back</Pagination.PrevTrigger>
        <Pagination.List />
        <Pagination.NextTrigger>Next</Pagination.NextTrigger>
      </Pagination.Root>
      <output>Page {page} of 20</output>
    </>
  );
};
```

## Parts to style

### Pagination.Root
`[data-scope="pagination"][data-part="root"]`, a `<nav>`

### Pagination.FirstTrigger
`[data-scope="pagination"][data-part="first-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled

### Pagination.PrevTrigger
`[data-scope="pagination"][data-part="prev-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled

### Pagination.List
`[data-scope="pagination"][data-part="list"]`, a `<div>`

### Pagination.Item
`[data-scope="pagination"][data-part="item"]`, a `<button>`. Props: `page`
- `data-index` = The index of the item
- `data-selected` = Present when selected

### Pagination.Ellipsis
`[data-scope="pagination"][data-part="ellipsis"]`, a `<span>`

### Pagination.NextTrigger
`[data-scope="pagination"][data-part="next-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled

### Pagination.LastTrigger
`[data-scope="pagination"][data-part="last-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled

## Props of Pagination.Root

- `page` (`number`): The controlled active page
- `pageSize` (`number`): The controlled number of data items per page
- `count` (`number`): Total number of data items
- `siblingCount` (`number`, default 1): Number of pages to show beside active page
- `boundaryCount` (`number`, default 1): Number of pages to show at the beginning and end
- `onPageChange` (`((details: { page: number; pageSize: number }) => void)`): Called when the page number is changed
- `onPageSizeChange` (`((details: { pageSize: number }) => void)`): Called when the page size is changed
