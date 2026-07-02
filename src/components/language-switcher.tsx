"use client";
import { usePathname, useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { locales, isLocale, localeNames, type Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";

export function LanguageSwitcher({ current }: { current: Locale }) {
  const pathname = usePathname();
  const router = useRouter();

  function switchTo(next: Locale) {
    const segments = pathname.split("/");
    // segments[0] is "" (leading slash); segments[1] is the current locale.
    if (isLocale(segments[1])) {
      segments[1] = next;
    } else {
      segments.splice(1, 0, next);
    }
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=${60 * 60 * 24 * 365}`;
    router.push(segments.join("/") || "/");
    router.refresh();
  }

  const other = locales.find((l) => l !== current)!;

  return (
    <Button variant="ghost" size="sm" onClick={() => switchTo(other)} title={localeNames[other]}>
      <Globe className="h-4 w-4" />
      {localeNames[other]}
    </Button>
  );
}
