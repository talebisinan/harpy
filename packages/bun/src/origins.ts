/** Whether a request was meant for this server. A website could point its own name at this machine and then pass every same-origin check. */
export function isFor(hostname: string, request: Request): boolean {
  return hostname !== "localhost" || ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname);
}

/** Whether it comes from a program or from the app's own page, and not from another website. */
export function isNotFromOtherSite(hostname: string, request: Request): boolean {
  return isFor(hostname, request) && (!request.headers.has("origin") || isFromOwnPage(hostname, request));
}

/** Browsers let any site open a WebSocket to this server, so other origins have to be turned away. */
export function isFromOwnPage(hostname: string, request: Request): boolean {
  const origin = request.headers.get("origin");
  return isFor(hostname, request) && origin !== null && URL.parse(origin)?.host === request.headers.get("host");
}
