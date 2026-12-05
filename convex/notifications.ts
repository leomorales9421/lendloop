'use node';

import crypto from 'node:crypto';
import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction } from './_generated/server';

export const dispatchLoanEvent = internalAction({
  args: {
    loanId: v.id('loans'),
    eventType: v.string(),
    toolName: v.string(),
    status: v.string(),
    recipientLabel: v.string(),
  },
  handler: async (ctx, args) => {
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const webhookSecret = process.env.N8N_WEBHOOK_SECRET;

    if (!webhookUrl || !webhookSecret) {
      console.warn('[n8n] N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET not set; skipping webhook.');
      return;
    }

    // Data-minimized payload: only fields needed for notification
    const payload = JSON.stringify({
      eventId: `${args.eventType}:${args.loanId}:${Date.now()}`,
      loanId: args.loanId,
      eventType: args.eventType,
      toolName: args.toolName,
      status: args.status,
      recipientLabel: args.recipientLabel,
      timestamp: new Date().toISOString(),
    });

    const signature = crypto
      .createHmac('sha256', webhookSecret)
      .update(payload)
      .digest('hex');

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-lendloop-signature': `sha256=${signature}`,
      },
      body: payload,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`n8n webhook failed (${res.status}): ${text.slice(0, 200)}`);
    }

    await ctx.runMutation(internal.loans.recordAutomationAck, {
      loanId: args.loanId,
      idempotencyKey: `notify:${args.eventType}:${args.loanId}`,
      eventType: args.eventType,
      summary: `Notification sent (${args.status})`,
    });
  },
});
