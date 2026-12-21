import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin, getCurrentUser } from "./lib/auth";
import { todayUtc } from "./lib/dates";

export const allLoans = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me || me.role !== "admin") return null;
    const loans = await ctx.db.query("loans").order("desc").take(200);
    const today = todayUtc();
    return await Promise.all(
      loans.map(async (l) => {
        const [lender, borrower] = await Promise.all([ctx.db.get(l.lenderId), ctx.db.get(l.borrowerId)]);
        return {
          _id: l._id,
          toolName: l.toolName,
          status: l.status,
          startDate: l.startDate,
          endDate: l.endDate,
          overdue: l.status === "approved" && l.endDate < today,
          lender: lender ? { _id: lender._id, name: lender.name, trustedLender: lender.trustedLender } : null,
          borrower: borrower ? { name: borrower.name } : null,
        };
      }),
    );
  },
});

export const lenders = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me || me.role !== "admin") return null;
    const users = await ctx.db.query("users").take(500);
    return users.map((u) => ({ _id: u._id, name: u.name, role: u.role, trustedLender: u.trustedLender }));
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    await requireAdmin(ctx);
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError("User not found");
    await ctx.db.patch(userId, { trustedLender: trusted });
  },
});
