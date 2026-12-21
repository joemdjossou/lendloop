import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser, getCurrentUser } from "./lib/auth";
import { LIMITS } from "./lib/constants";
import { validateToolInput } from "./lib/validate";

const toolInput = {
  name: v.string(),
  category: v.string(),
  condition: v.string(),
  description: v.string(),
};

/** Public, unauthenticated: available tools with name and category only (no owner data). */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_available", (q) => q.eq("available", true))
      .order("desc")
      .take(100);
    return tools.map((t) => ({ _id: t._id, name: t.name, category: t.category }));
  },
});

/** Signed-in browse view: all tools with availability, optional category filter. */
export const list = query({
  args: { category: v.optional(v.string()) },
  handler: async (ctx, { category }) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const tools = category
      ? await ctx.db.query("tools").withIndex("by_category", (q) => q.eq("category", category)).take(200)
      : await ctx.db.query("tools").order("desc").take(200);
    return await Promise.all(
      tools.map(async (t) => {
        const owner = await ctx.db.get(t.ownerId);
        return {
          _id: t._id,
          name: t.name,
          category: t.category,
          condition: t.condition,
          description: t.description,
          available: t.available,
          isMine: t.ownerId === me._id,
          // Only a display name and trust badge; never the owner's email.
          owner: owner ? { name: owner.name, trustedLender: owner.trustedLender } : null,
        };
      }),
    );
  },
});

export const myListings = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    return await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: toolInput,
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const data = validateToolInput(args);
    const count = (await ctx.db.query("tools").withIndex("by_owner", (q) => q.eq("ownerId", me._id)).collect())
      .length;
    if (count >= LIMITS.maxListingsPerUser) throw new ConvexError("Listing limit reached");
    return await ctx.db.insert("tools", { ...data, ownerId: me._id, available: true });
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...toolInput },
  handler: async (ctx, { toolId, ...args }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId !== me._id) throw new ConvexError("You can only edit your own listings");
    await ctx.db.patch(toolId, validateToolInput(args));
  },
});

/** Owners delete their own listings; admins may remove any listing. */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId !== me._id && me.role !== "admin") throw new ConvexError("Not allowed");
    const loans = await ctx.db.query("loans").withIndex("by_tool", (q) => q.eq("toolId", toolId)).collect();
    if (loans.some((l) => l.status === "approved")) {
      throw new ConvexError("This tool is currently on loan; mark it returned first");
    }
    for (const l of loans) {
      if (l.status === "requested") await ctx.db.patch(l._id, { status: "cancelled", decidedAt: Date.now() });
    }
    await ctx.db.delete(toolId);
  },
});
