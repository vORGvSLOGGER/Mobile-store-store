import Link from "next/link";
import { Wrench, Package, Radio } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const features = [
    { icon: Wrench, title: dict.landing.featureTicketsTitle, body: dict.landing.featureTicketsBody },
    { icon: Package, title: dict.landing.featureInventoryTitle, body: dict.landing.featureInventoryBody },
    { icon: Radio, title: dict.landing.featureTrackingTitle, body: dict.landing.featureTrackingBody },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2 text-lg font-bold text-brand-700">
          <Wrench className="h-5 w-5" />
          {dict.appName}
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher current={locale} />
          <Link href={`/${locale}/login`}>
            <Button variant="secondary" size="sm">
              {dict.landing.ctaLogin}
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <h1 className="max-w-3xl text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
          {dict.landing.tagline}
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-slate-600">{dict.landing.subtitle}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href={`/${locale}/signup`}>
            <Button size="lg">{dict.landing.ctaStart}</Button>
          </Link>
          <Link href={`/${locale}/login`}>
            <Button size="lg" variant="secondary">
              {dict.landing.ctaLogin}
            </Button>
          </Link>
        </div>

        <div className="mt-16 grid w-full gap-5 sm:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card p-6 text-start shadow-sm">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mb-1 font-semibold text-slate-800">{f.title}</h3>
              <p className="text-sm text-slate-600">{f.body}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="px-6 py-6 text-center text-sm text-slate-400">
        {dict.appName}
      </footer>
    </div>
  );
}
