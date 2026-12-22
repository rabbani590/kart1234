// Errors that escape a page or route handler. Handlers wrapped in route() are noted in src/server/http.ts.
import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { messageOf, noteProblem } = await import("./server/problems");
  await noteProblem("server", `${request.method} ${context.routePath}`, messageOf(error));
};
