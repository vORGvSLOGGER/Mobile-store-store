import "server-only";
import type { Locale } from "./config";

const dictionaries = {
  ar: () => import("./messages/ar.json").then((m) => m.default),
  en: () => import("./messages/en.json").then((m) => m.default),
} as const;

export type Dictionary = Awaited<ReturnType<(typeof dictionaries)["en"]>>;

export const getDictionary = async (locale: Locale): Promise<Dictionary> =>
  dictionaries[locale]();
