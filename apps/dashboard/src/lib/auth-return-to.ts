const fallbackAuthReturnTo = "/chat";
const validationOrigin = "https://luna.invalid";

export function safeAuthReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallbackAuthReturnTo;
  }

  try {
    const url = new URL(value, validationOrigin);
    if (url.origin !== validationOrigin) return fallbackAuthReturnTo;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallbackAuthReturnTo;
  }
}
