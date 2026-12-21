import { ConvexError } from "convex/values";
import { CATEGORIES, CONDITIONS, LIMITS } from "./constants";

export function clean(s: string, max: number, field: string, required = true): string {
  const out = s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (required && !out) throw new ConvexError(`${field} is required`);
  if (out.length > max) throw new ConvexError(`${field} must be at most ${max} characters`);
  return out;
}

export function validateToolInput(input: {
  name: string;
  category: string;
  condition: string;
  description: string;
}) {
  const name = clean(input.name, LIMITS.toolName, "Name");
  const description = clean(input.description, LIMITS.description, "Description", false);
  if (!(CATEGORIES as readonly string[]).includes(input.category)) throw new ConvexError("Unknown category");
  if (!(CONDITIONS as readonly string[]).includes(input.condition)) throw new ConvexError("Unknown condition");
  return { name, description, category: input.category, condition: input.condition };
}
