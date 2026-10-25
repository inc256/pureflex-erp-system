/** Accept only same-origin relative paths to prevent open redirects. */
export function safeRedirect(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  let path = value;
  try {
    if (/^https?:\/\//i.test(value)) {
      if (typeof window === "undefined") return fallback;
      const url = new URL(value);
      if (url.origin !== window.location.origin) return fallback;
      path = url.pathname + url.search + url.hash;
    }
  } catch {
    return fallback;
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  if (path.startsWith("/auth") || path.startsWith("/reset-password") || path.startsWith("/setup"))
    return fallback;
  return path;
}
