import { TOKEN } from "./sign-in.ts";

/** Stands in for a worker's app. It is a program of its own, and needs nothing from Harpy: any WebSocket will do. */
const [address = "ws://localhost:3000/team", worker = "Ada"] = process.argv.slice(2);
// @ts-expect-error Bun can send headers, but the types here are those of browsers, which cannot.
const socket = new WebSocket(address, { headers: { authorization: `Bearer ${TOKEN}` } });

const work = async (title: string) => {
  const task = { id: crypto.randomUUID(), worker, title };
  socket.send(JSON.stringify({ ...task, status: "working" }));
  await Bun.sleep(1000);
  socket.send(JSON.stringify({ ...task, status: "done" }));
};

socket.onopen = () => work("Fix the kitchen tap");
socket.onmessage = ({ data }) => work(JSON.parse(String(data)).title);
socket.onclose = ({ code }) => {
  console.log(`The connection ended with code ${code}`);
  process.exit();
};
