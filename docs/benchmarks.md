# Benchmarks

These measure how long people wait or how long the page is frozen, not how Harpy compares with other libraries. Lower is better everywhere. A screen shows a new frame about every 17 ms, so no change can show much sooner than that.

Measured on 2026-12-26, with one run of each script, while nothing else was using the CPU noticeably:

- **Machine:** AMD Ryzen 9 7900X3D (12 cores, 24 threads), 61 GB RAM, Linux 7.3.6, Bun 1.5.0
- **Browser:** Chromium 158.0.8127.36, headless
- **Accuracy:** the browser had no real screen. Your numbers will differ, so compare the rows of a table with each other.

The commands run in a checkout of Harpy after `bun install`. They use Google Chrome, or the Chromium that `HARPY_TEST_CHROME` names.

## Responsiveness

```sh
bun benchmarks/responsiveness/run.ts
```

**Does heavy code freeze the page?** A click starts a computation of 1.5 seconds. While the page is frozen, it can't scroll or react. Medians of 7 rounds.

| Feature runs | Result after | Longest freeze |
| --- | --- | --- |
| On the page | 1,472 ms | 1,472 ms |
| In the background | 1,478 ms | 17 ms |

## Routes

```sh
bun benchmarks/routes/measure.ts
```

**How long does it take to open another page of the app?** From the click on a link in `examples/routes` until the next page is shown. Medians of 30 rounds.

| | Time |
| --- | --- |
| To a list of 60 links | 16.5 ms |
| To one of them | 15.7 ms |
| Same screen, other values | 15.8 ms |
| Back to the list | 16.5 ms |

With a server 100 ms away (one round each), for a `runOn.both` screen:

| | Time |
| --- | --- |
| First visit | 123.6 ms |
| Second visit | 17.0 ms |
| First visit, pointed at the link 100 ms before | 16.8 ms |

## Long list

```sh
bun benchmarks/long-list/measure.ts
```

**How long does it take until rows from a database show?** `examples/orders` has a million orders and loads only the visible ones. Medians of 15 rounds, and of 7 searches.

| | Server next to the browser | Server 100 ms away |
| --- | --- | --- |
| Scroll to a far place | 32 ms | 143 ms |
| Search | 44 ms | 213 ms |

The first answer of the server, with 100 rows, took 2 ms. Each open page took 1.11 MB of the server's memory.

## Replace all

```sh
bun benchmarks/replace-all/measure.ts
```

**How long does it take to replace every row of a list?** Each cell has three times in ms, as visible / all / freeze. Medians of 5 rounds.

- **Visible**: until the screen shows only new rows.
- **All**: until the rows off screen that the script checks are new too.
- **Freeze**: the longest time without a new frame.

| Rows | `<For>` on the page | `<For>` in the background | `<VirtualList>` on the page | `<VirtualList>` in the background |
| --- | --- | --- | --- | --- |
| 100 | 20 / 20 / 16 | 47 / 47 / 17 | 19 / 19 / 16 | 46 / 46 / 17 |
| 1,000 | 116 / 116 / 107 | 152 / 152 / 22 | 20 / 66 / 17 | 45 / 66 / 17 |
| 10,000 | 1,328 / 1,328 / 1,291 | 1,396 / 1,396 / 153 | 22 / 100 / 22 | 46 / 87 / 19 |
| 30,000 | 3,535 / 3,535 / 3,416 | 3,956 / 3,956 / 471 | 20 / 21 / 16 | 47 / 47 / 17 |

Above 10,000 rows, `<VirtualList>` keeps only the rows near the screen ([large lists](large-lists.md)).

## Not measured

- **Other libraries.** The scripts for js-framework-benchmark are here, but there are no results yet.
- **Memory of the page** (`benchmarks/replace-all/memory.ts`).
