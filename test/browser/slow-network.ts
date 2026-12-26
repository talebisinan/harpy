import type { Socket } from "bun";

type Line = { queue: Uint8Array[]; other: Socket<Line> | null };

/** Stands between the browser and a server, adding delay and cutting connections on request. */
export function startSlowNetwork(target: number) {
  let oneWayDelay = 0;
  let down = false;
  const open = new Set<Socket<Line>>();

  const forward = (to: Socket<Line>, data: Uint8Array) => setTimeout(() => to.write(data), oneWayDelay);
  const listener = Bun.listen<Line>({
    hostname: "localhost",
    port: 0,
    socket: {
      async open(browser) {
        browser.data = { queue: [], other: null };
        if (down) return void browser.end();
        open.add(browser);
        const server = await Bun.connect<Line>({
          hostname: "localhost",
          port: target,
          socket: {
            open: socket => void (socket.data = { queue: [], other: browser }),
            data: (_, data) => void forward(browser, new Uint8Array(data)),
            close: () => void browser.end(),
          },
        });
        browser.data.other = server;
        for (const data of browser.data.queue) forward(server, data);
      },
      data(browser, data) {
        const copy = new Uint8Array(data);
        if (browser.data.other === null) browser.data.queue.push(copy);
        else forward(browser.data.other, copy);
      },
      close(browser) {
        open.delete(browser);
        browser.data.other?.end();
      },
    },
  });

  return {
    url: `http://localhost:${listener.port}/`,
    setRoundTrip: (milliseconds: number) => void (oneWayDelay = milliseconds / 2),
    goDown() {
      down = true;
      for (const socket of open) socket.terminate();
    },
    comeBack: () => void (down = false),
    [Symbol.dispose]: () => listener.stop(true),
  };
}
