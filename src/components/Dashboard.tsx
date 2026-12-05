'use client';

import { UserButton } from '@clerk/nextjs';
import { useMutation, useQuery } from 'convex/react';
import { BadgeCheck, Pencil, Plus, Shield, Trash2, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { BorrowModal } from './BorrowModal';
import { formatRelativeTime, StatusBadge } from './StatusBadge';

type Tab = 'browse' | 'listings' | 'requests' | 'incoming' | 'admin';
const CATEGORIES = ['All', 'Power Tools', 'Garden', 'Kitchen', 'Camping', 'Other'] as const;
const TOOL_CATEGORIES = ['Power Tools', 'Garden', 'Kitchen', 'Camping', 'Other'] as const;
const CONDITIONS = ['Like New', 'Good', 'Well-Used'] as const;

export function Dashboard() {
  const syncUser = useMutation(api.users.syncCurrentUser);
  const me = useQuery(api.users.me);
  const [tab, setTab] = useState<Tab>('browse');
  const [category, setCategory] = useState<string>('All');
  const [borrowTarget, setBorrowTarget] = useState<{
    _id: Id<'tools'>;
    name: string;
    ownerName: string;
  } | null>(null);

  useEffect(() => {
    syncUser().catch(console.error);
  }, [syncUser]);

  const browseTools = useQuery(api.tools.listBrowse, me ? { category } : 'skip');
  const myTools = useQuery(api.tools.listMine, me ? {} : 'skip');
  const myRequests = useQuery(api.loans.listMyRequests, me ? {} : 'skip');
  const incomingRequests = useQuery(api.loans.listIncomingRequests, me ? {} : 'skip');

  const pendingIncomingCount =
    incomingRequests?.filter((r) => r.status === 'pending').length ?? 0;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="border-b border-[#E5E0D8] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1B4332] text-white">
                <Wrench className="h-4 w-4" />
              </span>
              <span className="text-lg font-semibold tracking-tight">LendLoop</span>
            </div>

            <nav className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'browse', label: 'Browse' },
                  { id: 'listings', label: 'My listings' },
                  { id: 'requests', label: 'My requests' },
                  {
                    id: 'incoming',
                    label:
                      pendingIncomingCount > 0
                        ? `Incoming (${pendingIncomingCount})`
                        : 'Incoming',
                  },
                  ...(me?.role === 'admin' ? [{ id: 'admin' as const, label: 'Admin' }] : []),
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'bg-[#1B4332] text-white'
                      : 'text-[#57534E] hover:bg-[#F4F1EA] hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {me?.role === 'admin' && (
              <span className="inline-flex items-center gap-1 rounded border border-[#E5E0D8] bg-[#FAF8F5] px-2 py-0.5 text-xs font-medium text-[#1B4332]">
                <Shield className="h-3 w-3" /> Admin
              </span>
            )}
            <UserButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {tab === 'browse' && (
          <section>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Neighborhood Tools</h1>
                <p className="text-sm text-[#57534E]">
                  Pick a tool and request dates directly from your neighbor.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      category === cat
                        ? 'border-[#1B4332] bg-[#1B4332] text-white'
                        : 'border-[#E5E0D8] bg-white text-[#57534E] hover:border-[#1C1917]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {!browseTools ? (
              <p className="text-sm text-[#57534E]">Loading tools...</p>
            ) : browseTools.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D6D0C4] bg-white p-10 text-center text-sm text-[#57534E]">
                No tools in this category yet.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {browseTools.map((tool) => (
                  <article
                    key={tool._id}
                    className="flex flex-col justify-between rounded-lg border border-[#E5E0D8] bg-white p-5"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded bg-[#F4F1EA] px-2 py-0.5 text-xs font-medium text-[#57534E]">
                          {tool.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            tool.available ? 'text-emerald-800' : 'text-amber-800'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              tool.available ? 'bg-emerald-600' : 'bg-amber-600'
                            }`}
                          />
                          {tool.available ? 'Available' : 'On loan'}
                        </span>
                      </div>

                      <h2 className="text-base font-semibold text-[#1C1917]">{tool.name}</h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                        {tool.description}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-[#F0ECE4] pt-3">
                      <div className="mb-3 flex items-center justify-between text-xs text-[#57534E]">
                        <span className="inline-flex items-center gap-1">
                          {tool.ownerName}
                          {tool.ownerTrusted && (
                            <span
                              title="Trusted Lender"
                              className="inline-flex items-center gap-0.5 text-[#1B4332]"
                            >
                              <BadgeCheck className="h-3.5 w-3.5" />
                              Trusted
                            </span>
                          )}
                        </span>
                        <span>{tool.condition}</span>
                      </div>

                      {tool.isOwner ? (
                        <span className="block rounded-md border border-[#E5E0D8] bg-[#FAF8F5] py-1.5 text-center text-xs font-medium text-[#57534E]">
                          Your listing
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!tool.available}
                          onClick={() =>
                            setBorrowTarget({
                              _id: tool._id,
                              name: tool.name,
                              ownerName: tool.ownerName,
                            })
                          }
                          className="w-full rounded-md bg-[#1B4332] py-2 text-xs font-medium text-white transition-colors hover:bg-[#143326] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500 cursor-pointer"
                        >
                          {tool.available ? 'Request borrow' : 'Currently unavailable'}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'listings' && <MyListingsSection tools={myTools ?? []} />}
        {tab === 'requests' && <MyRequestsSection requests={myRequests ?? []} />}
        {tab === 'incoming' && <IncomingRequestsSection requests={incomingRequests ?? []} />}
        {tab === 'admin' && me?.role === 'admin' && <AdminSection />}
      </main>

      <BorrowModal tool={borrowTarget} onClose={() => setBorrowTarget(null)} />
    </div>
  );
}

function MyListingsSection({
  tools,
}: {
  tools: Array<{
    _id: Id<'tools'>;
    name: string;
    category: 'Power Tools' | 'Garden' | 'Kitchen' | 'Camping' | 'Other';
    condition: 'Like New' | 'Good' | 'Well-Used';
    description: string;
    available: boolean;
  }>;
}) {
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);

  const [editingId, setEditingId] = useState<Id<'tools'> | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<(typeof TOOL_CATEGORIES)[number]>('Power Tools');
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number]>('Good');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  function startEdit(t: (typeof tools)[number]) {
    setEditingId(t._id);
    setName(t.name);
    setCategory(t.category);
    setCondition(t.condition);
    setDescription(t.description);
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setName('');
    setCategory('Power Tools');
    setCondition('Good');
    setDescription('');
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId) {
        await updateTool({ toolId: editingId, name, category, condition, description });
      } else {
        await createTool({ name, category, condition, description });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save tool');
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <form
        onSubmit={handleSubmit}
        className="h-fit rounded-lg border border-[#E5E0D8] bg-white p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {editingId ? 'Edit tool' : 'List a new tool'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#57534E] underline"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#57534E]">Tool name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="DeWalt 20V Cordless Drill"
            className="w-full rounded-md border border-[#E5E0D8] px-3 py-2 text-sm focus:border-[#1B4332] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as (typeof TOOL_CATEGORIES)[number])}
              className="w-full rounded-md border border-[#E5E0D8] bg-white px-2.5 py-2 text-sm"
            >
              {TOOL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">Condition</label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as (typeof CONDITIONS)[number])}
              className="w-full rounded-md border border-[#E5E0D8] bg-white px-2.5 py-2 text-sm"
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#57534E]">
            Short description
          </label>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Includes two charged batteries and standard drill bit set."
            className="w-full rounded-md border border-[#E5E0D8] px-3 py-2 text-sm focus:border-[#1B4332] focus:outline-none"
          />
        </div>

        {error && <p className="text-xs font-medium text-red-700">{error}</p>}

        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#1B4332] py-2 text-sm font-medium text-white hover:bg-[#143326] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {editingId ? 'Save changes' : 'Publish listing'}
        </button>
      </form>

      <div className="lg:col-span-2 space-y-3">
        <h2 className="text-base font-semibold">Your shared tools ({tools.length})</h2>
        {tools.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D6D0C4] bg-white p-8 text-center text-sm text-[#57534E]">
            You haven&apos;t listed any tools yet.
          </div>
        ) : (
          tools.map((t) => (
            <div
              key={t._id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-[#E5E0D8] bg-white p-4"
            >
              <div className="max-w-lg">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{t.name}</span>
                  <span className="rounded bg-[#F4F1EA] px-2 py-0.5 text-xs text-[#57534E]">
                    {t.category}
                  </span>
                  <span className="text-xs text-[#57534E]">· {t.condition}</span>
                </div>
                <p className="mt-1 text-sm text-[#57534E]">{t.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(t)}
                  className="inline-flex items-center gap-1 rounded border border-[#E5E0D8] px-2.5 py-1 text-xs font-medium text-[#57534E] hover:bg-[#FAF8F5]"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => removeTool({ toolId: t._id }).catch((e) => alert(e.message))}
                  className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function MyRequestsSection({
  requests,
}: {
  requests: Array<{
    _id: Id<'loans'>;
    toolName: string;
    lenderName: string;
    startDate: string;
    endDate: string;
    status: string;
    note?: string;
    lastReminderAt?: number;
    lastReminderSummary?: string;
  }>;
}) {
  const cancelRequest = useMutation(api.loans.cancelMyRequest);

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">My borrow requests ({requests.length})</h2>
      {requests.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D6D0C4] bg-white p-8 text-center text-sm text-[#57534E]">
          No borrow requests yet.
        </div>
      ) : (
        requests.map((r) => {
          const ago = formatRelativeTime(r.lastReminderAt);
          return (
            <div
              key={r._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E5E0D8] bg-white p-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold">{r.toolName}</span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="font-mono-tabular mt-1 text-xs text-[#57534E]">
                  {r.startDate} → {r.endDate} · Owner: {r.lenderName}
                </p>
                {r.lastReminderSummary && ago && (
                  <p className="mt-1 text-xs text-[#1B4332]">
                    Automation: {r.lastReminderSummary} ({ago})
                  </p>
                )}
              </div>
              {r.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => cancelRequest({ loanId: r._id })}
                  className="rounded border border-[#E5E0D8] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#FAF8F5]"
                >
                  Cancel
                </button>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}

function IncomingRequestsSection({
  requests,
}: {
  requests: Array<{
    _id: Id<'loans'>;
    toolName: string;
    borrowerName: string;
    startDate: string;
    endDate: string;
    status: string;
    note?: string;
    lastReminderAt?: number;
    lastReminderSummary?: string;
  }>;
}) {
  const actOnRequest = useMutation(api.loans.actOnRequest);

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Incoming borrow requests ({requests.length})</h2>
      {requests.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D6D0C4] bg-white p-8 text-center text-sm text-[#57534E]">
          No incoming requests yet.
        </div>
      ) : (
        requests.map((r) => {
          const ago = formatRelativeTime(r.lastReminderAt);
          return (
            <div
              key={r._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E5E0D8] bg-white p-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold">{r.toolName}</span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="font-mono-tabular mt-1 text-xs text-[#57534E]">
                  {r.startDate} → {r.endDate} · Requested by {r.borrowerName}
                </p>
                {r.note && <p className="mt-1 text-xs italic text-[#57534E]">&ldquo;{r.note}&rdquo;</p>}
                {r.lastReminderSummary && ago && (
                  <p className="mt-1 text-xs text-[#1B4332]">
                    Automation: {r.lastReminderSummary} ({ago})
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {r.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => actOnRequest({ loanId: r._id, action: 'approve' })}
                      className="rounded-md bg-[#1B4332] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#143326]"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => actOnRequest({ loanId: r._id, action: 'decline' })}
                      className="rounded-md border border-[#E5E0D8] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#FAF8F5]"
                    >
                      Decline
                    </button>
                  </>
                )}
                {r.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => actOnRequest({ loanId: r._id, action: 'return' })}
                    className="rounded-md bg-[#1B4332] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#143326]"
                  >
                    Mark returned
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}

function AdminSection() {
  const allLoans = useQuery(api.loans.listAllForAdmin);
  const allUsers = useQuery(api.users.listLendersForAdmin);
  const allTools = useQuery(api.tools.listBrowse, { category: 'All' });
  const toggleTrusted = useMutation(api.users.toggleTrustedLender);
  const removeAny = useMutation(api.tools.removeAnyAsAdmin);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Neighbors &amp; Trusted Lenders</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(allUsers ?? []).map((u) => (
            <div
              key={u._id}
              className="flex items-center justify-between rounded-lg border border-[#E5E0D8] bg-white p-3.5"
            >
              <div>
                <p className="text-sm font-medium">{u.displayName}</p>
                <p className="text-xs text-[#57534E]">{u.role}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleTrusted({ userId: u._id, trusted: !u.trustedLender })}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  u.trustedLender
                    ? 'border-[#1B4332] bg-[#1B4332] text-white'
                    : 'border-[#E5E0D8] bg-white text-[#57534E]'
                }`}
              >
                {u.trustedLender ? 'Trusted Lender' : 'Mark Trusted'}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Moderation: All Listings ({allTools?.length ?? 0})</h2>
        <div className="space-y-2">
          {(allTools ?? []).map((t) => (
            <div
              key={t._id}
              className="flex items-center justify-between rounded-lg border border-[#E5E0D8] bg-white px-4 py-2.5"
            >
              <div className="text-sm">
                <span className="font-medium">{t.name}</span>{' '}
                <span className="text-xs text-[#57534E]">
                  ({t.category}) · by {t.ownerName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => removeAny({ toolId: t._id })}
                className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">All Loans ({allLoans?.length ?? 0})</h2>
        <div className="space-y-2">
          {(allLoans ?? []).map((l) => (
            <div
              key={l._id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E0D8] bg-white px-4 py-2.5 text-sm"
            >
              <div>
                <span className="font-medium">{l.toolName}</span>{' '}
                <span className="font-mono-tabular text-xs text-[#57534E]">
                  {l.startDate} → {l.endDate} · {l.borrowerName} ← {l.lenderName}
                </span>
              </div>
              <StatusBadge status={l.status} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
