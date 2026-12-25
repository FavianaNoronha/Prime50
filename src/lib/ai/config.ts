import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export type Engine = "anthropic" | "openai" | "local";
/** Which brain answers. With no key set, the offline assistant does. */
export const engine = (): Engine =>
  process.env.ANTHROPIC_API_KEY ? "anthropic" : process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL ? "openai" : "local";

let client: Anthropic | undefined;
export const claude = () => (client ??= new Anthropic({ timeout: 60_000, maxRetries: 1 }));
export const CLAUDE_MODEL = () => process.env.ANTHROPIC_MODEL || "claude-opus-5-6";

export async function openaiChat(payload: Record<string, unknown>) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL, ...payload }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`OpenAI request failed: ${res.status}`);
  return (await res.json()) as {
    choices: { finish_reason: string; message: { content: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[];
  };
}
