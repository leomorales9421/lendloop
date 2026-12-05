import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalMutation, internalQuery, mutation, query } from './_generated/server';
import { requireAdmin, requireUser } from './lib/auth';

export const requestBorrow = mutation({
  args: {
    toolId: v.id('tools'),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const borrower = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error('Tool not found');
    if (!tool.available) throw new Error('This tool is currently on loan');
    if (tool.ownerId === borrower._id) {
      throw new Error('You cannot request to borrow your own tool');
    }
    if (!args.startDate || !args.endDate || args.startDate > args.endDate) {
      throw new Error('Invalid date range');
    }

    const existingPending = await ctx.db
      .query('loans')
      .withIndex('by_borrower', (q) => q.eq('borrowerId', borrower._id))
      .collect();

    if (
      existingPending.some(
        (l) => l.toolId === args.toolId && (l.status === 'pending' || l.status === 'approved')
      )
    ) {
      throw new Error('You already have an active or pending request for this tool');
    }

    const now = Date.now();
    const loanId = await ctx.db.insert('loans', {
      toolId: args.toolId,
      lenderId: tool.ownerId,
      borrowerId: borrower._id,
      startDate: args.startDate,
      endDate: args.endDate,
      status: 'pending',
      note: args.note?.trim().slice(0, 240),
      createdAt: now,
      updatedAt: now,
    });

    const lender = await ctx.db.get(tool.ownerId);
    await ctx.scheduler.runAfter(0, internal.notifications.dispatchLoanEvent, {
      loanId,
      eventType: 'request.created',
      toolName: tool.name,
      status: 'pending',
      recipientLabel: lender?.displayName ?? 'Lender',
    });

    return loanId;
  },
});

export const actOnRequest = mutation({
  args: {
    loanId: v.id('loans'),
    action: v.union(v.literal('approve'), v.literal('decline'), v.literal('return')),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error('Loan request not found');

    if (loan.lenderId !== user._id) {
      throw new Error('Forbidden: only the tool owner can manage this request');
    }

    const tool = await ctx.db.get(loan.toolId);
    if (!tool) throw new Error('Tool not found');

    const now = Date.now();
    let nextStatus = loan.status;

    if (args.action === 'approve') {
      if (loan.status !== 'pending') throw new Error('Only pending requests can be approved');
      if (!tool.available) throw new Error('Tool is already loaned out');
      nextStatus = 'approved';
      await ctx.db.patch(tool._id, { available: false });
    } else if (args.action === 'decline') {
      if (loan.status !== 'pending') throw new Error('Only pending requests can be declined');
      nextStatus = 'declined';
    } else if (args.action === 'return') {
      if (loan.status !== 'approved') throw new Error('Only approved loans can be marked returned');
      nextStatus = 'returned';
      await ctx.db.patch(tool._id, { available: true });
    }

    await ctx.db.patch(loan._id, { status: nextStatus, updatedAt: now });

    const borrower = await ctx.db.get(loan.borrowerId);
    await ctx.scheduler.runAfter(0, internal.notifications.dispatchLoanEvent, {
      loanId: loan._id,
      eventType: `request.${nextStatus}`,
      toolName: tool.name,
      status: nextStatus,
      recipientLabel: borrower?.displayName ?? 'Borrower',
    });
  },
});

export const cancelMyRequest = mutation({
  args: { loanId: v.id('loans') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error('Request not found');
    if (loan.borrowerId !== user._id) {
      throw new Error('Forbidden: you can only cancel your own request');
    }
    if (loan.status !== 'pending') {
      throw new Error('Only pending requests can be cancelled');
    }
    await ctx.db.patch(loan._id, { status: 'cancelled', updatedAt: Date.now() });
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query('loans')
      .withIndex('by_borrower', (q) => q.eq('borrowerId', user._id))
      .order('desc')
      .collect();

    return await Promise.all(
      loans.map(async (loan) => {
        const [tool, lender] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.lenderId),
        ]);
        return {
          ...loan,
          toolName: tool?.name ?? 'Removed tool',
          toolCategory: tool?.category ?? 'Other',
          lenderName: lender?.displayName ?? 'Neighbor',
          lenderTrusted: lender?.trustedLender ?? false,
        };
      })
    );
  },
});

export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query('loans')
      .withIndex('by_lender', (q) => q.eq('lenderId', user._id))
      .order('desc')
      .collect();

    return await Promise.all(
      loans.map(async (loan) => {
        const [tool, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
        ]);
        return {
          ...loan,
          toolName: tool?.name ?? 'Removed tool',
          toolCategory: tool?.category ?? 'Other',
          borrowerName: borrower?.displayName ?? 'Neighbor',
        };
      })
    );
  },
});

export const listAllForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query('loans').order('desc').collect();

    return await Promise.all(
      loans.map(async (loan) => {
        const [tool, lender, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.lenderId),
          ctx.db.get(loan.borrowerId),
        ]);
        return {
          ...loan,
          toolName: tool?.name ?? 'Removed tool',
          lenderName: lender?.displayName ?? 'Neighbor',
          borrowerName: borrower?.displayName ?? 'Neighbor',
        };
      })
    );
  },
});

/**
 * Internal query for n8n daily overdue check (returns minimal fields only).
 */
export const getOverdueLoansInternal = internalQuery({
  args: { todayIso: v.string() },
  handler: async (ctx, args) => {
    const approved = await ctx.db
      .query('loans')
      .withIndex('by_status', (q) => q.eq('status', 'approved'))
      .collect();

    const overdue = approved.filter((l) => l.endDate < args.todayIso);

    return await Promise.all(
      overdue.map(async (loan) => {
        const [tool, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
        ]);
        return {
          loanId: loan._id,
          toolName: tool?.name ?? 'Tool',
          endDate: loan.endDate,
          borrowerLabel: borrower?.displayName ?? 'Neighbor',
        };
      })
    );
  },
});

/**
 * Idempotent write-back from n8n after sending a reminder or notification.
 */
export const recordAutomationAck = internalMutation({
  args: {
    loanId: v.id('loans'),
    idempotencyKey: v.string(),
    eventType: v.string(),
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('automationLogs')
      .withIndex('by_idempotency', (q) => q.eq('idempotencyKey', args.idempotencyKey))
      .unique();

    if (existing) {
      return { deduplicated: true, logId: existing._id };
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error('Loan not found');
    }

    const now = Date.now();
    const logId = await ctx.db.insert('automationLogs', {
      loanId: args.loanId,
      idempotencyKey: args.idempotencyKey,
      eventType: args.eventType,
      summary: args.summary.slice(0, 160),
      createdAt: now,
    });

    await ctx.db.patch(args.loanId, {
      lastReminderAt: now,
      lastReminderSummary: args.summary.slice(0, 160),
    });

    return { deduplicated: false, logId };
  },
});
