// Simple global WebSocket open limiter: allow one new socket open per 1000ms
let lastOpenAt = 0;
const MIN_INTERVAL_MS = 1000;

export async function openWebSocketWithRateLimit(
  url: string
): Promise<WebSocket> {
  const now = Date.now();
  const since = now - lastOpenAt;
  if (since < MIN_INTERVAL_MS) {
    const wait = MIN_INTERVAL_MS - since;
    await new Promise((res) => setTimeout(res, wait));
  }
  // after waiting, create ws and record timestamp. Wait until OPEN before returning
  const ws = new WebSocket(url);
  lastOpenAt = Date.now();

  if (ws.readyState === WebSocket.OPEN) return ws;

  await new Promise<void>((resolve, reject) => {
    const onOpen = () => {
      cleanup();
      resolve();
    };
    const onError = (ev: Event) => {
      cleanup();
      reject(new Error("WebSocket error"));
    };
    const cleanup = () => {
      try {
        ws.removeEventListener("open", onOpen);
      } catch (e) {}
      try {
        ws.removeEventListener("error", onError);
      } catch (e) {}
    };
    ws.addEventListener("open", onOpen);
    ws.addEventListener("error", onError);
    // safety: timeout after 5s
    const to = setTimeout(() => {
      cleanup();
      reject(new Error("WebSocket open timeout"));
    }, 5000);
  });

  return ws;
}

// also allow resetting the limiter for tests
export function resetWsLimiter() {
  lastOpenAt = 0;
}

// Attach a rate-limited message handler to a WebSocket.
// The handler will be invoked at most once per `intervalMs` with the latest
// message event. Returns a cleanup function to remove the attached listener.
export function attachRateLimitedMessage(
  ws: WebSocket,
  handler: (ev: MessageEvent) => void,
  intervalMs = MIN_INTERVAL_MS
): () => void {
  let latest: MessageEvent | null = null;
  let lastInvoke = 0;
  let timer: number | null = null;

  const onMessage = (ev: MessageEvent) => {
    latest = ev;
    const now = Date.now();
    const elapsed = now - lastInvoke;
    if (elapsed >= intervalMs) {
      lastInvoke = now;
      try {
        handler(ev);
      } catch (e) {
        // ignore handler errors
      }
      latest = null;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    } else if (!timer) {
      timer = window.setTimeout(() => {
        timer = null;
        if (!latest) return;
        lastInvoke = Date.now();
        try {
          handler(latest as MessageEvent);
        } catch (e) {
          // ignore
        }
        latest = null;
      }, intervalMs - elapsed);
    }
  };

  ws.addEventListener("message", onMessage as any);

  return () => {
    try {
      ws.removeEventListener("message", onMessage as any);
    } catch (e) {
      // ignore
    }
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    latest = null;
  };
}
