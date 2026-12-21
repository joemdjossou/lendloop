import { mutation, query } from "./_generated/server";
import { isConfiguredAdmin, getCurrentUser } from "./lib/auth";

/**
 * Upserts the signed-in user from their verified Clerk identity.
 * Called by the client once per session. The role is derived on the server
 * from ADMIN_EMAILS and verified email; nothing the client sends affects it.
 */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const email = (identity.email ?? "").toLowerCase();
    const name = (identity.name ?? identity.nickname ?? email.split("@")[0] ?? "Neighbor").slice(0, 80);
    const role = email && identity.emailVerified !== false && isConfiguredAdmin(email) ? "admin" : "user";

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (existing) {
      if (existing.name !== name || existing.email !== email || existing.role !== role) {
        await ctx.db.patch(existing._id, { name, email, role });
      }
      return existing._id;
    }
    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name,
      email,
      role,
      trustedLender: false,
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return { _id: user._id, name: user.name, role: user.role, trustedLender: user.trustedLender };
  },
});
