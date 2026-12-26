import { expect, test } from "bun:test";
import { decodeForPage, encodeForPage, type FromServer } from "../src/frames.ts";
import { Inbox, Outbox } from "../src/outbox.ts";

test("frames survive the trip to the page", () => {
  const commit: FromServer = {
    number: 7,
    message: { kind: "commit", view: 2, seen: 5, batch: { ops: new Int32Array([1, -2, 3]), text: "\uFEFFhéllo 👋" } },
  };
  const bytes = encodeForPage(commit) as Uint8Array<ArrayBuffer>;
  expect(decodeForPage(bytes.buffer)).toEqual(commit);

  const seen: FromServer = { number: 8, message: { kind: "seen", view: 2, seen: 6 } };
  expect(decodeForPage(encodeForPage(seen) as string)).toEqual(seen);
});

test("messages arrive once and in order through random drops", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const outbox = new Outbox<number>();
  const inbox = new Inbox();
  const arrived: number[] = [];

  for (let value = 1; value <= 500; value++) {
    outbox.add(value);
    const connected = random() > 0.3;
    if (!connected) continue;
    // Reconnecting sends everything unconfirmed again, and the line can break part-way.
    for (const { number, message } of outbox.pending()) {
      if (random() < 0.1) break;
      if (inbox.accept(number)) arrived.push(message);
    }
    if (random() > 0.5) outbox.confirm(inbox.received);
  }
  for (const { number, message } of outbox.pending()) if (inbox.accept(number)) arrived.push(message);
  expect(arrived).toEqual(Array.from({ length: 500 }, (_, index) => index + 1));
});

test("a gap is an error, not a silent loss", () => {
  expect(() => new Inbox().accept(2)).toThrow("Expected message 1");
});
