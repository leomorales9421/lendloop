import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const toolCategories = v.union(
  v.literal('Power Tools'),
  v.literal('Garden'),
  v.literal('Kitchen'),
  v.literal('Camping'),
  v.literal('Other')
);

export const toolConditions = v.union(
  v.literal('Like New'),
  v.literal('Good'),
  v.literal('Well-Used')
);

export const loanStatuses = v.union(
  v.literal('pending'),
  v.literal('approved'),
  v.literal('declined'),
  v.literal('returned'),
  v.literal('cancelled')
);

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    displayName: v.string(),
    email: v.optional(v.string()),
    role: v.union(v.literal('admin'), v.literal('user')),
    trustedLender: v.boolean(),
    createdAt: v.number(),
  }).index('by_clerk_id', ['clerkId']),

  tools: defineTable({
    name: v.string(),
    category: toolCategories,
    condition: toolConditions,
    description: v.string(),
    ownerId: v.id('users'),
    available: v.boolean(),
    createdAt: v.number(),
  })
    .index('by_owner', ['ownerId'])
    .index('by_category', ['category'])
    .index('by_available', ['available']),

  loans: defineTable({
    toolId: v.id('tools'),
    lenderId: v.id('users'),
    borrowerId: v.id('users'),
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatuses,
    note: v.optional(v.string()),
    lastReminderAt: v.optional(v.number()),
    lastReminderSummary: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_tool', ['toolId'])
    .index('by_lender', ['lenderId'])
    .index('by_borrower', ['borrowerId'])
    .index('by_status', ['status']),

  automationLogs: defineTable({
    loanId: v.id('loans'),
    idempotencyKey: v.string(),
    eventType: v.string(),
    summary: v.string(),
    createdAt: v.number(),
  })
    .index('by_loan', ['loanId'])
    .index('by_idempotency', ['idempotencyKey']),
});
