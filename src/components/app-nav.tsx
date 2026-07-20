"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Wrench,
  Package,
  Users,
  BarChart3,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Locale } from "@/i18n/config";

const ICONS = {
  dashboard: LayoutDashboard,
  tickets: Wrench,
  inventory: Package,
  customers: Users,
  reports: BarChart3,
  settings: Settings,
} as const;

export type NavKey = keyof typeof ICONS;

export function AppNav({
  locale,
  items,
}: {
  locale: Locale;
  items: { key: NavKey; label: string }[];
}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {items.map(({ key, label }) => {
        const href = `/${locale}/${key}`;
        const active = pathname.startsWith(href);
        const Icon = ICONS[key];
        return (
          <Link
            key={key}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-brand-50 text-brand-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
