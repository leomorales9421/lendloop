import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireAdmin, requireUser } from './lib/auth';

function isBootstrapAdmin(email?: string): boolean {
  if (!email) return false;
  const raw = process.env.ADMIN_EMAILS || '';
  const allowed = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error('Unauthorized');
    }

    const existing = await ctx.db
      .query('users')
      .withIndex('by_clerk_id', (q) => q.eq('clerkId', identity.subject))
      .unique();

    const displayName =
      identity.name ||
      identity.nickname ||
      identity.email?.split('@')[0] ||
      'Neighbor';
    const shouldBeAdmin = isBootstrapAdmin(identity.email);

    if (existing) {
      await ctx.db.patch(existing._id, {
        displayName,
        email: identity.email,
        ...(shouldBeAdmin && existing.role !== 'admin' ? { role: 'admin' } : {}),
      });
      return existing._id;
    }

    return await ctx.db.insert('users', {
      clerkId: identity.subject,
      displayName,
      email: identity.email,
      role: shouldBeAdmin ? 'admin' : 'user',
      trustedLender: false,
      createdAt: Date.now(),
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query('users')
      .withIndex('by_clerk_id', (q) => q.eq('clerkId', identity.subject))
      .unique();

    if (!user) return null;

    return {
      _id: user._id,
      displayName: user.displayName,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});

export const listLendersForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query('users').collect();
    return users.map((u) => ({
      _id: u._id,
      displayName: u.displayName,
      role: u.role,
      trustedLender: u.trustedLender,
      createdAt: u.createdAt,
    }));
  },
});

export const toggleTrustedLender = mutation({
  args: { userId: v.id('users'), trusted: v.boolean() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error('User not found');
    await ctx.db.patch(args.userId, { trustedLender: args.trusted });
  },
});
