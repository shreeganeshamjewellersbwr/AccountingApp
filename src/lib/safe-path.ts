/** Only same-site paths: rejects "//host", "/\host" and anything with a scheme or control characters. */
export function safeNextPath(next: string): string {
  if (!next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f]/.test(next)) return "/";
  try {
    const u = new URL(next, "http://x.invalid");
    return u.host === "x.invalid" ? u.pathname + u.search : "/";
  } catch {
    return "/";
  }
}
