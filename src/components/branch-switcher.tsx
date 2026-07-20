"use client";

import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import type { BranchInfo } from "@/lib/auth/session";

export function BranchSwitcher({
  branches,
  activeBranchId,
  label,
}: {
  branches: BranchInfo[];
  activeBranchId: string;
  label: string;
}) {
  const router = useRouter();

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    document.cookie = `branch=${e.target.value}; path=/; max-age=${60 * 60 * 24 * 365}`;
    router.refresh();
  }

  if (branches.length === 1) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
        <MapPin className="h-4 w-4 shrink-0" />
        <span className="truncate">{branches[0].name}</span>
      </div>
    );
  }

  return (
    <label className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-600">
      <MapPin className="h-4 w-4 shrink-0" />
      <span className="sr-only">{label}</span>
      <select
        value={activeBranchId}
        onChange={onChange}
        className="w-full bg-transparent py-0.5 text-sm text-slate-700 focus:outline-none"
      >
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}
