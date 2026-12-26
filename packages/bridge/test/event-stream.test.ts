import { expect, test } from "bun:test";
import { EventStreamParser, type StreamEvent } from "../src/event-stream.ts";

function parse(parts: readonly string[]) {
  const events: StreamEvent[] = [];
  const parser = new EventStreamParser(event => events.push(event));
  for (const part of parts) parser.read(part);
  return { events, parser };
}

const TEXT = ': hi\r\nid: 1\r\nevent: a\r\ndata: x: y\r\ndata\r\ndata:  z\r\n\r\nretry: 20\rretry: soon\rdata:b\r\rid\ndata: c\n\nevent: lost\n\ndata: unfinished';
const EXPECTED = [
  { type: "a", data: "x: y\n\n z", lastEventId: "1" },
  { type: "message", data: "b", lastEventId: "1" },
  { type: "message", data: "c", lastEventId: "" },
];

test("reads fields, line ends and comments as the standard says", () => {
  const { events, parser } = parse([TEXT]);
  expect(events).toEqual(EXPECTED);
  expect(parser.retry).toBe(20);
});

test("the text can be cut anywhere", () => {
  for (let at = 0; at < TEXT.length; at++) expect(parse([TEXT.slice(0, at), TEXT.slice(at)]).events).toEqual(EXPECTED);
  expect(parse([...TEXT]).events).toEqual(EXPECTED);
});
