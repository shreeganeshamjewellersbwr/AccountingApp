import { makeT, type T } from "./i18n";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export function errorMessage(err: unknown, t: T = makeT("en")): string {
  if (err instanceof Error && err.message) return err.message;
  return t("Something went wrong. Please try again.", "कुछ गड़बड़ हो गई। फिर कोशिश करें।");
}
