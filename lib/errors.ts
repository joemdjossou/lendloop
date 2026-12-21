import { ConvexError } from "convex/values";

/** Human-readable message from a Convex mutation error. */
export function errorMessage(e: unknown): string {
  if (e instanceof ConvexError) return typeof e.data === "string" ? e.data : "Something went wrong";
  if (e instanceof Error) {
    const m = e.message.match(/Uncaught (?:ConvexError|Error): (.*?)(?:\n|$)/);
    return m?.[1] ?? "Something went wrong";
  }
  return "Something went wrong";
}
