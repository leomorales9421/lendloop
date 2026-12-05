'use client';

import { SignInButton } from '@clerk/nextjs';
import { useQuery } from 'convex/react';
import { Wrench } from 'lucide-react';
import { api } from '../../convex/_generated/api';

export function PublicBoard() {
  const tools = useQuery(api.tools.listPublic);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="border-b border-[#E5E0D8] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1B4332] text-white">
              <Wrench className="h-4 w-4" />
            </span>
            <span className="text-lg font-semibold tracking-tight">LendLoop</span>
          </div>

          <SignInButton mode="modal">
            <button
              type="button"
              className="rounded-md bg-[#1B4332] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143326] cursor-pointer"
            >
              Sign in to lend or borrow
            </button>
          </SignInButton>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-10 max-w-2xl">
          <p className="font-mono-tabular mb-2 text-xs uppercase tracking-widest text-[#57534E]">
            Neighborhood Tool Library
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
            Borrow what you need. Lend what you don&apos;t.
          </h1>
          <p className="mt-3 text-base text-[#57534E]">
            Available tools shared by neighbors nearby. Sign in to view tool condition,
            request a borrow window, or list tools from your own shed.
          </p>
        </div>

        <section aria-label="Available tools">
          <div className="mb-4 flex items-center justify-between border-b border-[#E5E0D8] pb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#57534E]">
              Currently Available
            </h2>
            <span className="font-mono-tabular text-xs text-[#57534E]">
              {tools ? `${tools.length} listed` : 'Loading...'}
            </span>
          </div>

          {tools === undefined ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-20 animate-pulse rounded-lg border border-[#E5E0D8] bg-white"
                />
              ))}
            </div>
          ) : tools.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#D6D0C4] bg-white px-6 py-12 text-center">
              <p className="text-sm text-[#57534E]">
                No tools are currently listed as available. Sign in to add the first one.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <li
                  key={tool._id}
                  className="flex items-center justify-between rounded-lg border border-[#E5E0D8] bg-white px-4 py-3.5"
                >
                  <span className="font-medium text-[#1C1917]">{tool.name}</span>
                  <span className="rounded bg-[#F4F1EA] px-2.5 py-1 text-xs font-medium text-[#57534E]">
                    {tool.category}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
