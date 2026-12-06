'use client';

import { useAuth } from '@clerk/nextjs';
import { Dashboard } from '@/components/Dashboard';
import { PublicBoard } from '@/components/PublicBoard';

export default function HomePage() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm text-[#57534E]">
        Loading...
      </div>
    );
  }

  return isSignedIn ? <Dashboard /> : <PublicBoard />;
}
