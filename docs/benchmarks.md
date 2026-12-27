# Benchmarks

These measure how long people wait or how long the page is frozen. Only [Other libraries](#other-libraries) compares Harpy with other libraries. Lower is better everywhere. A screen shows a new frame about every 17 ms, so no change can show much sooner than that.

Except for [Other libraries](#other-libraries), measured on 2026-12-26, with one run of each script, while nothing else was using the CPU noticeably:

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

## Other libraries

**How long does harpy take in [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark) beside Solid, Svelte, Vue and React?** The nine duration tests of its official runner, on a table of rows. The time of a test goes from the click until the page is painted.

- **Measured:** 2026-12-27, 1 sitting, 6 rounds, each with every version once, in random order, 1 iteration each
- **Machine:** AMD Ryzen 9 7900X3D (12 cores, 24 threads), 62 GB RAM, Linux 7.3.6, Bun 1.5.0
- **Browser:** Chromium 156.0.8078.159, headless, without its sandbox
- **Load:** 1-minute load from 1.2 to 12.2 while measuring, so the computer was not quiet
- **Versions:** harpy of this repository on 2026-12-27 (build `75534b381a884c60`), Solid 1.9.3, Svelte 5.42.1, Vue 3.5.39, React 19.2.0 (`react-hooks`), js-framework-benchmark at `b1b9f73`

The run was started with `--rounds 12` and ended after 6 whole rounds, which are the ones reported here; why it ended early was not recorded.

Harpy changed after these measurements, by repairs to rows with conditions, to `<select>` values and forms, and by removing a speed-up that took a table part out of the page while it was first filled (which may affect the tests that fill an empty table), so these numbers are not exactly today's harpy.

`harpy-background` is harpy with the feature running in the background. All numbers are in [results.json](../benchmarks/js-framework-benchmark/results.json).

Medians in ms, lower is better.

| Benchmark | harpy | harpy-background | solid | svelte | vue | react-hooks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 01_run1k | 67.5 | 80.3 | 72.8 | 69.8 | 73.3 | 78.5 |
| 02_replace1k | 76.2 | 88.3 | 78.9 | 76.1 | 81.8 | 86.3 |
| 03_update10th1k_x16 | 27.1 | 44.5 | 26.0 | 28.1 | 37.8 | 33.7 |
| 04_select1k | 6.4 | 21.1 | 6.8 | 9.4 | 8.0 | 10.4 |
| 05_swap1k | 33.9 | 51.9 | 34.6 | 34.0 | 45.8 | 276.7 |
| 06_remove-one-1k | 30.6 | 44.0 | 30.3 | 31.4 | 46.5 | 33.0 |
| 07_create10k | 696.1 | 716.7 | 695.8 | 713.9 | 841.2 | 861.3 |
| 08_create1k-after1k_x2 | 75.7 | 91.1 | 68.9 | 75.2 | 93.8 | 80.8 |
| 09_clear1k_x8 | 29.5 | 50.7 | 28.2 | 33.3 | 44.5 | 41.8 |
| Geometric mean | 48.3 | 71.7 | 48.3 | 51.8 | 62.0 | 73.6 |
| Spread of the mean between rounds: lowest to highest (rounds) | 46.4 to 57.0 (6) | 66.9 to 109.8 (6) | 46.3 to 51.6 (6) | 49.0 to 69.9 (6) | 54.0 to 74.5 (6) | 72.8 to 77.1 (6) |

Ratio of harpy's time to each library's: median over the rounds (95% interval). Below 1, harpy is faster.

| Benchmark | to harpy-background | to solid | to svelte | to vue | to react-hooks |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01_run1k | 0.83 (0.77 to 0.93) | 0.97 (0.88 to 1.00) | 0.97 (0.77 to 1.29) | 0.92 (0.87 to 1.11) | 0.91 (0.82 to 1.09) |
| 02_replace1k | 0.86 (0.81 to 0.91) | 1.03 (0.84 to 1.17) | 0.97 (0.83 to 1.20) | 0.94 (0.77 to 1.14) | 0.85 (0.84 to 1.03) |
| 03_update10th1k_x16 | 0.62 (0.46 to 0.71) | 1.03 (0.85 to 1.40) | 0.94 (0.65 to 1.22) | 0.82 (0.58 to 1.00) | 0.81 (0.77 to 0.87) |
| 04_select1k | 0.29 (0.27 to 0.38) | 0.93 (0.90 to 1.20) | 0.67 (0.55 to 0.89) | 0.77 (0.62 to 1.13) | 0.61 (0.59 to 0.77) |
| 05_swap1k | 0.67 (0.46 to 0.71) | 1.01 (0.84 to 1.09) | 1.01 (0.70 to 1.17) | 0.78 (0.49 to 0.92) | 0.13 (0.11 to 0.13) |
| 06_remove-one-1k | 0.71 (0.54 to 1.00) | 1.03 (0.99 to 1.16) | 0.98 (0.61 to 1.23) | 0.81 (0.46 to 0.87) | 0.97 (0.88 to 1.06) |
| 07_create10k | 0.97 (0.80 to 1.09) | 1.00 (0.97 to 1.09) | 0.97 (0.79 to 1.06) | 0.88 (0.66 to 0.92) | 0.81 (0.80 to 0.88) |
| 08_create1k-after1k_x2 | 0.79 (0.69 to 1.01) | 1.10 (1.03 to 1.21) | 0.96 (0.74 to 1.20) | 0.79 (0.64 to 0.93) | 0.92 (0.90 to 1.03) |
| 09_clear1k_x8 | 0.59 (0.50 to 0.66) | 1.08 (0.86 to 1.17) | 0.95 (0.53 to 1.08) | 0.68 (0.53 to 0.79) | 0.66 (0.56 to 0.83) |
| Geometric mean | 0.66 (0.58 to 0.76) | 1.03 (0.94 to 1.10) | 0.89 (0.77 to 1.02) | 0.77 (0.72 to 0.87) | 0.65 (0.63 to 0.73) |
| Geometric mean, lowest to highest round (rounds) | 0.52 to 0.78 (6) | 0.94 to 1.13 (6) | 0.73 to 1.06 (6) | 0.69 to 0.88 (6) | 0.62 to 0.74 (6) |

By geometric mean, **no claim that harpy leads**: its interval is not below 1 against Solid (ratio 1.03, 0.94 to 1.10) or against Svelte (0.89, 0.77 to 1.02). It is below 1 against Vue (0.77, 0.72 to 0.87) and React (0.65, 0.63 to 0.73), but [the second session](#a-second-session) did not repeat the lead over Vue. Six rounds are the fewest that give an interval, so the intervals are wide.

Where harpy is not ahead, which means that the interval reaches 1 or above (+ means that harpy takes longer). A negative number here is a lead that these rounds don't prove:

- 01_run1k, to solid: -2.9%, 95% interval -12.0% to +0.1%
- 01_run1k, to svelte: -3.2%, 95% interval -23.3% to +29.2%
- 01_run1k, to vue: -7.7%, 95% interval -12.9% to +11.0%
- 01_run1k, to react-hooks: -8.5%, 95% interval -17.6% to +8.8%
- 02_replace1k, to solid: +2.6%, 95% interval -15.9% to +17.1%
- 02_replace1k, to svelte: -3.2%, 95% interval -16.7% to +20.2%
- 02_replace1k, to vue: -5.5%, 95% interval -22.9% to +14.2%
- 02_replace1k, to react-hooks: -14.6%, 95% interval -16.3% to +2.9%
- 03_update10th1k_x16, to solid: +3.3%, 95% interval -14.7% to +40.2%
- 03_update10th1k_x16, to svelte: -6.0%, 95% interval -34.9% to +21.6%
- 04_select1k, to solid: -7.3%, 95% interval -9.9% to +19.9%
- 04_select1k, to vue: -22.8%, 95% interval -38.2% to +12.8%
- 05_swap1k, to solid: +1.2%, 95% interval -15.8% to +8.7%
- 05_swap1k, to svelte: +0.9%, 95% interval -29.8% to +16.8%
- 06_remove-one-1k, to solid: +3.0%, 95% interval -1.1% to +16.0%
- 06_remove-one-1k, to svelte: -2.4%, 95% interval -39.0% to +23.2%
- 06_remove-one-1k, to react-hooks: -2.9%, 95% interval -12.0% to +6.2%
- 07_create10k, to solid: -0.4%, 95% interval -2.5% to +9.0%
- 07_create10k, to svelte: -3.1%, 95% interval -20.5% to +5.7%
- 08_create1k-after1k_x2, to solid: +9.8%, 95% interval +3.3% to +20.9%
- 08_create1k-after1k_x2, to svelte: -4.1%, 95% interval -26.3% to +20.3%
- 08_create1k-after1k_x2, to react-hooks: -7.8%, 95% interval -10.0% to +3.5%
- 09_clear1k_x8, to solid: +8.2%, 95% interval -14.0% to +17.0%
- 09_clear1k_x8, to svelte: -4.8%, 95% interval -46.8% to +8.1%

### What is not solved

- **No proven lead over Solid or Svelte.** Neither session shows one. In the second one the ratios are below 1 (0.92 and 0.91), but both intervals reach above 1.
- **Appending 1,000 rows.** In the first session harpy took 9.8% longer than Solid. The second session does not show a difference (+4.2%, -23.0% to +19.2%) and does not rule one out. No cause is known.
- **Layout when every 10th row is updated.** In a separate measurement against plain DOM code (keyed/vanillajs), before the last speed-up and with the CPU slowed 4 times, the browser needed 1.2 ms more layout time for harpy (95% interval 0.6 to 1.7, 246 rounds). Why is not known. Its raw numbers are not in the repository.
- **One speed-up flatters harpy in this benchmark:** the row that an emptied list [remembers](#before-and-after-the-speed-ups).
- **The gain from the speed-ups is not settled.** It showed in the first session, but not in [the second](#a-second-session) or on [a table nobody tuned for](#a-table-nobody-tuned-for).

### Before and after the speed-ups

`harpy-before` is harpy as it was before its speed-ups, built and measured in the same rounds.

| | harpy-before | harpy |
| --- | ---: | ---: |
| Geometric mean, all rounds | 56.4 ms | 48.3 ms |
| Geometric mean, median of the rounds | 56.0 ms | 48.9 ms |
| Change within the rounds (95% interval) | | -10.7% (-26.0% to -4.2%) |
| Spread of the change between rounds | | -36.8% to -4.1% (6 rounds) |

In the first session the interval is below zero and new harpy was faster in all 6 rounds. [The second session](#a-second-session) does not show a difference. In neither is the gain in ms larger than the spread between rounds or between the sessions:

| Geometric mean, all rounds | First session | Second session |
| --- | ---: | ---: |
| Old (harpy-before) | 56.4 ms | 67.9 ms |
| New (harpy) | 48.3 ms | 66.4 ms |
| Gain | 8.1 ms | 1.5 ms |
| Spread of old between rounds (highest minus lowest) | 40.6 ms | 18.7 ms |
| Spread of new between rounds | 10.7 ms | 21.7 ms |
| Change within the rounds (95% interval) | -10.7% (-26.0% to -4.2%) | -6.2% (-15.0% to +11.9%) |
| Spread of the change between rounds | -36.8% to -4.1% | -22.3% to +17.1% |

Between the two sessions, old differs by 11.5 ms and new by 18.1 ms.

- **First session:** the gain of 8.1 ms is smaller than all four spreads in ms: old between rounds (40.6), new between rounds (10.7), old between sessions (11.5) and new between sessions (18.1). The change of 10.7% is also smaller than the width of its spread between rounds (32.7 points).
- **Second session:** the gain of 1.5 ms is smaller than all four: 18.7, 21.7, 11.5 and 18.1 ms. The change of 6.2% is smaller than the width of its spread (39.4 points).
- **What the first session's gain does exceed:** zero, in each of its rounds. That is a statement about the direction, taken within rounds, where load mostly cancels out. It did not hold in the second session, where new was faster in 4 of 6 rounds.

One of the speed-ups flatters harpy here. An emptied list remembers its last row, so that the browser does not forget how rows are laid out in memory, or the fast code made for them. This helps mainly when a full garbage collection ran before the list is filled again. The official runner forces one before each measured click. In an app it happens only now and then.

#### A table nobody tuned for

The speed-ups were found and tuned on the table above. [`tagged-table.tsx`](../benchmarks/js-framework-benchmark/tagged-table.tsx) has another row, decided before measuring: a component inside it, a nested `<For>` with three tags, more live text and attributes, and seven cells instead of four. Old and new harpy draw the same HTML for it after create, select, update, swap, remove, append and clear.

**Harpy's speed-ups give no proven gain on this table.** By geometric mean, new harpy is not faster than old.

Three separate runs on 2026-12-27 (builds `742a24c5a2a59a40` new and `7651d7b0ac9bf8ab` old), each with 4 rounds of old and new, 1 iteration and all nine tests. Same machine and browser as above, nothing else was run beside them, 1-minute load 1.0 to 5.2 on 24 threads. A run's geometric mean is the median of its rounds. A change above 0 means that new takes longer.

| Geometric mean | harpy-before | harpy | Change within the rounds |
| --- | ---: | ---: | ---: |
| Run 1 | 97.9 ms | 97.8 ms | +0.9% |
| Run 2 | 93.7 ms | 94.6 ms | -1.0% |
| Run 3 | 101.7 ms | 103.0 ms | +1.6% |
| Mean of the runs | 97.8 ms | 98.5 ms | |
| Spread between runs (highest minus lowest) | 8.0 ms | 8.4 ms | |

The gain is -0.7 ms (-0.7%): new took that much longer, which is far less than either spread.

Per test, as the mean over the three runs of each run's median. Gain and spread are in ms, and a gain below 0 means slower.

| Benchmark | harpy-before | harpy | Gain | Spread old / new |
| --- | ---: | ---: | ---: | ---: |
| 01_run1k | 136.3 | 134.8 | 1.5 (1.1%) | 1.8 / 9.0 |
| 02_replace1k | 146.2 | 149.2 | -3.0 (-2.1%) | 4.7 / 15.9 |
| 03_update10th1k_x16 | 88.6 | 91.3 | -2.7 (-3.1%) | 13.1 / 19.5 |
| 04_select1k | 10.8 | 10.8 | 0.0 (0.3%) | 0.8 / 1.3 |
| 05_swap1k | 59.7 | 55.8 | 3.9 (6.5%) | 8.6 / 8.6 |
| 06_remove-one-1k | 51.9 | 53.4 | -1.5 (-2.9%) | 3.0 / 5.9 |
| 07_create10k | 1405.9 | 1376.0 | 30.0 (2.1%) | 45.6 / 79.0 |
| 08_create1k-after1k_x2 | 145.3 | 144.7 | 0.7 (0.5%) | 9.8 / 5.6 |
| 09_clear1k_x8 | 71.0 | 70.9 | 0.1 (0.1%) | 8.5 / 7.6 |

Slower on average were replace, update every 10th row and remove, none by more than the spread. No test's gain is larger than both spreads either. Swap comes closest to a real gain: new was faster in all three runs (by 3.3% to 10.4% within the rounds), and in 11 of the 12 rounds.

The raw numbers are in `second-table-run1.json` to `second-table-run3.json` beside the scripts. To repeat it, after the two builds under "Repeating it" below (`build.ts` writes this page too, as `harpy-tagged`):

```sh
for i in 1 2 3; do
  bun benchmarks/js-framework-benchmark/measure.ts --frameworks harpy-tagged,harpy-tagged-before --iterations 1 --rounds 4 --out /tmp/second-table-run$i.json
  bun benchmarks/js-framework-benchmark/summary.ts /tmp/second-table-run$i.json
done
```

### A second session

- **Measured:** 2026-12-27, later than the first, 1 sitting, 6 rounds, 1 iteration each
- **Versions:** harpy, harpy-before, Solid, Svelte, Vue and React, with the same builds as above. `harpy-background` was left out.
- **Machine and browser:** as above
- **Load:** 1-minute load from 4.2 to 28.0 on 24 threads, much busier than the first session

All numbers are in [second-session.json](../benchmarks/js-framework-benchmark/second-session.json). Every time is higher than in the first session, so compare the ratios.

| | harpy | harpy-before | solid | svelte | vue | react-hooks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Geometric mean | 66.4 ms | 67.9 ms | 69.8 ms | 70.1 ms | 71.8 ms | 100.4 ms |

| harpy's time to | First session (95% interval) | Second session (95% interval) | Do they agree? |
| --- | ---: | ---: | --- |
| Solid, geometric mean | 1.03 (0.94 to 1.10) | 0.92 (0.82 to 1.10) | Yes: no lead shown |
| Svelte, geometric mean | 0.89 (0.77 to 1.02) | 0.91 (0.85 to 1.06) | Yes: no lead shown |
| Vue, geometric mean | 0.77 (0.72 to 0.87) | 0.91 (0.81 to 1.03) | No: the second shows no lead |
| React, geometric mean | 0.65 (0.63 to 0.73) | 0.67 (0.56 to 0.72) | Yes: harpy is ahead |
| Solid, appending 1,000 rows | +9.8% (+3.3% to +20.9%) | +4.2% (-23.0% to +19.2%) | No: the second does not show that harpy is slower. It does not rule it out either |

A ratio below 1, or a percentage below 0, means that harpy is faster. So there is still no claim that harpy leads.

The [guard against slowdowns](../CONTRIBUTING.md) compared this session with the first and passed: harpy relative to the four libraries changed by +1.2% (95% interval -8.5% to +12.9%), the limit is +8%.

To repeat this session and the comparison, after the two builds under "Repeating it" below:

```sh
bun benchmarks/js-framework-benchmark/measure.ts --frameworks harpy,harpy-before,solid,svelte,vue,react-hooks --iterations 1 --rounds 6 --out /tmp/harpy-now.json
bun benchmarks/js-framework-benchmark/summary.ts /tmp/harpy-now.json
bun benchmarks/js-framework-benchmark/compare.ts /tmp/harpy-now.json
```

### Repeating it

```sh
bun benchmarks/js-framework-benchmark/setup.ts
C=$PWD/node_modules/.cache/harpy-bench/js-framework-benchmark
# in a checkout of the older harpy, with today's benchmarks/ folder and after bun install:
bun benchmarks/js-framework-benchmark/build.ts "$C" -before
# back in this checkout:
bun benchmarks/js-framework-benchmark/measure.ts --frameworks harpy,harpy-before,harpy-background,solid,svelte,vue,react-hooks --iterations 1 --rounds 6 --out /tmp/comparison.json
bun benchmarks/js-framework-benchmark/summary.ts /tmp/comparison.json
```

The older harpy is not part of the repository. Without it, leave out its two commands and `harpy-before`. To continue the saved file with more rounds, give it as `--out` and raise `--rounds`. This works only on the same machine and browser, with the same builds.

## Not measured

- **Other libraries beyond the durations.** Of js-framework-benchmark, only the nine duration tests were run, not its memory, startup or size tests.
- **Memory of the page** (`benchmarks/replace-all/memory.ts`).
