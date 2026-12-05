import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireAdmin, requireUser } from './lib/auth';
import { toolCategories, toolConditions } from './schema';

/**
 * Public read-only listing: strictly returns name and category only (no owner details).
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query('tools')
      .withIndex('by_available', (q) => q.eq('available', true))
      .order('desc')
      .collect();

    return tools.map((t) => ({
      _id: t._id,
      name: t.name,
      category: t.category,
    }));
  },
});

export const listBrowse = query({
  args: {
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const currentUser = await requireUser(ctx);

    const tools =
      args.category && args.category !== 'All'
        ? await ctx.db
            .query('tools')
            .withIndex('by_category', (q) =>
              q.eq('category', args.category as 'Power Tools' | 'Garden' | 'Kitchen' | 'Camping' | 'Other')
            )
            .order('desc')
            .collect()
        : await ctx.db.query('tools').order('desc').collect();

    const owners = new Map<string, { displayName: string; trustedLender: boolean }>();
    for (const tool of tools) {
      if (!owners.has(tool.ownerId)) {
        const owner = await ctx.db.get(tool.ownerId);
        owners.set(tool.ownerId, {
          displayName: owner?.displayName ?? 'Neighbor',
          trustedLender: owner?.trustedLender ?? false,
        });
      }
    }

    return tools.map((t) => {
      const owner = owners.get(t.ownerId)!;
      return {
        _id: t._id,
        name: t.name,
        category: t.category,
        condition: t.condition,
        description: t.description,
        available: t.available,
        isOwner: t.ownerId === currentUser._id,
        ownerName: owner.displayName,
        ownerTrusted: owner.trustedLender,
        createdAt: t.createdAt,
      };
    });
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return await ctx.db
      .query('tools')
      .withIndex('by_owner', (q) => q.eq('ownerId', user._id))
      .order('desc')
      .collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: toolCategories,
    condition: toolConditions,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = args.name.trim();
    const description = args.description.trim();

    if (name.length < 2 || name.length > 80) {
      throw new Error('Tool name must be between 2 and 80 characters');
    }
    if (description.length < 5 || description.length > 500) {
      throw new Error('Description must be between 5 and 500 characters');
    }

    return await ctx.db.insert('tools', {
      name,
      category: args.category,
      condition: args.condition,
      description,
      ownerId: user._id,
      available: true,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id('tools'),
    name: v.string(),
    category: toolCategories,
    condition: toolConditions,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error('Tool not found');
    if (tool.ownerId !== user._id) {
      throw new Error('Forbidden: only the owner can edit this listing');
    }

    await ctx.db.patch(args.toolId, {
      name: args.name.trim(),
      category: args.category,
      condition: args.condition,
      description: args.description.trim(),
    });
  },
});

export const remove = mutation({
  args: { toolId: v.id('tools') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error('Tool not found');

    if (tool.ownerId !== user._id && user.role !== 'admin') {
      throw new Error('Forbidden: you cannot delete this listing');
    }

    const activeLoans = await ctx.db
      .query('loans')
      .withIndex('by_tool', (q) => q.eq('toolId', args.toolId))
      .collect();

    const hasApproved = activeLoans.some((l) => l.status === 'approved');
    if (hasApproved) {
      throw new Error('Cannot delete a tool that is currently on an active loan');
    }

    await ctx.db.delete(args.toolId);
  },
});

export const removeAnyAsAdmin = mutation({
  args: { toolId: v.id('tools') },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error('Tool not found');
    await ctx.db.delete(args.toolId);
  },
});
