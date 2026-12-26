/** Calls `done` when the animations and transitions that are running on `element` have ended, or at once if there are none. */
export function whenExitEnds(element: HTMLElement, done: () => void): void {
  const running = element.getAnimations().filter(({ playState, effect }) =>
    playState === "running" && effect?.getComputedTiming().endTime !== Infinity);
  if (running.length === 0) return done();
  void Promise.allSettled(running.map(({ finished }) => finished)).then(done);
}
