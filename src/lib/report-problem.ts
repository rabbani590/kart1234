// Tells the server when something breaks in the browser, for the list on /admin/health.
const sent = new Set<string>();
const MAX_PER_VISIT = 5;
// Bad mobile internet and browser add-ons are not faults of the site.
const NOT_OURS = /failed to fetch|load failed|networkerror|network error|network connection|aborted|^script error|extension:\/\/|ResizeObserver loop|loading chunk|dynamically imported module/i;

export function reportProblem(error: unknown, from = "") {
  try {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : typeof error === "string" ? error : "";
    const stack = error instanceof Error ? (error.stack ?? "") : "";
    if (!message || NOT_OURS.test(message) || /extension:\/\//.test(stack + from) || sent.has(message) || sent.size >= MAX_PER_VISIT) return;
    sent.add(message);
    void fetch("/api/problems", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ place: location.pathname, message: message.slice(0, 500) }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Reporting must never break the page.
  }
}
