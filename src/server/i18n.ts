import "server-only";
import { cache } from "react";
import { asLang, makeT, type Lang, type T } from "@/lib/i18n";
import { getCurrentUser } from "./auth";

/** the signed-in user's language (English when signed out) */
export const getLang = cache(async (): Promise<Lang> => asLang((await getCurrentUser())?.lang));

export async function getT(): Promise<T> {
  return makeT(await getLang());
}
