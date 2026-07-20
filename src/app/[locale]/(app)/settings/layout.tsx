import { cookies } from "next/headers";
import Link from "next/link";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";

export default async function SettingsLayout({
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
  const { ctx } = await requireSession(locale, cookieStore.get("branch")?.value);

  const tabs = [
    ...(ctx.role === "owner"
      ? [
          { href: `/${locale}/settings/branches`, label: dict.settings.branches },
          { href: `/${locale}/settings/team`, label: dict.settings.team },
        ]
      : []),
    { href: `/${locale}/settings/profile`, label: dict.settings.profile },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{dict.settings.title}</h1>
      <div className="flex gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="rounded-t-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            {t.label}
          </Link>
        ))}
      </div>
      {children}
    </div>
  );
}
