import { httpRouter } from 'convex/http';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { httpAction } from './_generated/server';

const http = httpRouter();

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function verifyHmacSha256(secret: string, body: string, headerSig: string | null): Promise<boolean> {
  if (!headerSig) return false;
  const cleanSig = headerSig.replace(/^sha256=/i, '').toLowerCase();
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return constantTimeEquals(cleanSig, expectedHex);
}

function authorizeBearer(req: Request): boolean {
  const apiSecret = process.env.N8N_API_SECRET;
  const authHeader = req.headers.get('authorization');
  if (!apiSecret || !authHeader?.startsWith('Bearer ')) return false;
  return constantTimeEquals(authHeader.slice(7).trim(), apiSecret);
}

/**
 * GET /api/n8n/overdue-loans
 * Called daily by n8n to fetch approved loans past their endDate.
 */
http.route({
  path: '/api/n8n/overdue-loans',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    if (!authorizeBearer(req)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const loans = await ctx.runQuery(internal.loans.getOverdueLoansInternal, { todayIso });

    return new Response(JSON.stringify({ date: todayIso, loans }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }),
});

/**
 * POST /api/n8n/reminder-ack
 * Idempotent write-back from n8n after sending an overdue reminder.
 * Requires both Bearer N8N_API_SECRET and HMAC-SHA256 x-lendloop-signature.
 */
http.route({
  path: '/api/n8n/reminder-ack',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    if (!authorizeBearer(req)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const rawBody = await req.text();
    const webhookSecret = process.env.N8N_WEBHOOK_SECRET || '';
    const sigHeader = req.headers.get('x-lendloop-signature');

    if (!webhookSecret || !(await verifyHmacSha256(webhookSecret, rawBody, sigHeader))) {
      return new Response(JSON.stringify({ error: 'Invalid HMAC signature' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = JSON.parse(rawBody) as {
      loanId?: string;
      idempotencyKey?: string;
      summary?: string;
    };

    if (!body.loanId || !body.idempotencyKey) {
      return new Response(JSON.stringify({ error: 'loanId and idempotencyKey are required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const result = await ctx.runMutation(internal.loans.recordAutomationAck, {
      loanId: body.loanId as Id<'loans'>,
      idempotencyKey: body.idempotencyKey,
      eventType: 'overdue.reminder',
      summary: body.summary || 'Overdue reminder sent',
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }),
});

export default http;
