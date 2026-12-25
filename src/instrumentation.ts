/** Runs once when the server starts. The import sits inside the check so that only the Node.js build contains the timer. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.TIMERS !== "off") (await import("./instrumentation-node")).startTimers();
  }
}
