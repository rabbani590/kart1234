// Errors that escape a page or route handler. Handlers wrapped in route() are noted in src/server/http.ts.
import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Pages are only ever read here (there are no server actions). Anything else sent to them comes from
  // bots looking for holes, and their broken forms are not faults of the site.
  if (context.routeType !== "route" && !["GET", "HEAD"].includes(request.method)) return;
  const { messageOf, noteProblem } = await import("./server/problems");
  await noteProblem("server", `${request.method} ${context.routePath}`, messageOf(error));
};
