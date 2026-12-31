/** Runs once when the server starts. The import sits inside the check so that only the Node.js build contains the timer. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.TIMERS !== "off") (await import("./instrumentation-node")).startTimers();
  }
}

/** A page that failed on the server. Buttons and forms are reported by route() in lib/api.ts. */
export async function onRequestError(_error: unknown, request: { path: string; method: string }) {
  if (process.env.NEXT_RUNTIME === "nodejs") await (await import("./lib/faults")).tellFault(request.method, request.path);
}
