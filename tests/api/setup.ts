import { spawn } from "node:child_process";
import { API_PORT } from "./http";

export default async function setup() {
  const server = spawn(process.execPath, ["tests/server.mjs", String(API_PORT), "api"], { stdio: ["ignore", "ignore", "inherit"] });
  let exited = false;
  server.on("exit", () => { exited = true; });
  const until = Date.now() + 180_000;
  for (;;) {
    if (exited) throw new Error("The test server stopped before it was ready.");
    if (await fetch(`http://localhost:${API_PORT}/login`).then((r) => r.ok, () => false)) break;
    if (Date.now() > until) { server.kill(); throw new Error("The test server took too long to start."); }
    await new Promise((r) => setTimeout(r, 500));
  }
  return () => { server.kill(); };
}
