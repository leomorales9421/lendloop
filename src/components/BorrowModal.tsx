'use client';

import { useMutation } from 'convex/react';
import { X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';

interface BorrowModalProps {
  tool: { _id: Id<'tools'>; name: string; ownerName: string } | null;
  onClose: () => void;
}

export function BorrowModal({ tool, onClose }: BorrowModalProps) {
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!tool) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tool) return;
    setError(null);
    setSubmitting(true);
    try {
      await requestBorrow({ toolId: tool._id, startDate, endDate, note: note || undefined });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg border border-[#E5E0D8] bg-white p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-[#1C1917]">Request to borrow</h3>
            <p className="text-sm text-[#57534E]">
              {tool.name} · listed by {tool.ownerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#57534E] hover:bg-[#F4F1EA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Start date</label>
              <input
                type="date"
                required
                min={today}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="font-mono-tabular w-full rounded-md border border-[#E5E0D8] px-3 py-2 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Return date</label>
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="font-mono-tabular w-full rounded-md border border-[#E5E0D8] px-3 py-2 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">
              Note for neighbor (optional)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Picking up Saturday morning for a quick deck repair..."
              className="w-full rounded-md border border-[#E5E0D8] px-3 py-2 text-sm focus:border-[#1B4332] focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-700">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#E5E0D8] px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#FAF8F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Send request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
