import { cookies } from "next/headers";
import Link from "next/link";
import { Wrench, LogOut } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { AppNav, type NavKey } from "@/components/app-nav";
import { BranchSwitcher } from "@/components/branch-switcher";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const branchCookie = cookieStore.get("branch")?.value;
  const { ctx } = await requireSession(locale, branchCookie);

  const navItems: { key: NavKey; label: string }[] = [
    { key: "dashboard", label: dict.nav.dashboard },
    { key: "tickets", label: dict.nav.tickets },
    { key: "inventory", label: dict.nav.inventory },
    { key: "customers", label: dict.nav.customers },
    { key: "reports", label: dict.nav.reports },
    { key: "settings", label: dict.nav.settings },
  ];

  const boundSignOut = signOut.bind(null, locale);

  return (
    <div className="flex min-h-screen">
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-slate-200 bg-white p-4 sm:flex">
        <Link
          href={`/${locale}/dashboard`}
          className="mb-6 flex items-center gap-2 px-2 text-lg font-bold text-brand-700"
        >
          <Wrench className="h-5 w-5" />
          {dict.appName}
        </Link>

        <div className="mb-4">
          <BranchSwitcher
            branches={ctx.branches}
            activeBranchId={ctx.activeBranch.id}
            label={dict.branch.switch}
          />
        </div>

        <AppNav locale={locale} items={navItems} />

        <div className="mt-auto space-y-2 border-t border-slate-100 pt-4">
          <div className="px-2 text-sm">
            <div className="font-medium text-slate-700">{ctx.fullName}</div>
            <div className="text-xs text-slate-400">
              {dict.roles[ctx.role]} · {ctx.orgName}
            </div>
          </div>
          <div className="flex items-center justify-between gap-1">
            <LanguageSwitcher current={locale} />
            <form action={boundSignOut}>
              <Button variant="ghost" size="sm" type="submit" title={dict.common.signOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="no-print sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:hidden">
          <Link href={`/${locale}/dashboard`} className="flex items-center gap-2 font-bold text-brand-700">
            <Wrench className="h-5 w-5" />
            {dict.appName}
          </Link>
          <LanguageSwitcher current={locale} />
        </header>

        <main className="flex-1 p-4 sm:p-8">{children}</main>

        {/* Mobile bottom nav */}
        <nav className="no-print sticky bottom-0 z-10 grid grid-cols-6 border-t border-slate-200 bg-white sm:hidden">
          {navItems.map(({ key, label }) => (
            <Link
              key={key}
              href={`/${locale}/${key}`}
              className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-slate-500"
            >
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
