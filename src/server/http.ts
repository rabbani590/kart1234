// Small helpers shared by every route handler in src/app/api.
import { after, connection, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { withActor } from "./actor";
import { messageOf, noteProblem } from "./problems";
import { freshAreas } from "./areas";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const ok = <T>(data: T, init?: ResponseInit) => NextResponse.json(data, init);

export function fail(e: unknown, req?: unknown) {
  if (e instanceof ApiError) {
    return NextResponse.json({ error: { code: e.code, message: e.message, ...e.extra } }, { status: e.status });
  }
  if (unreadableText(e)) return NextResponse.json({ error: { code: "bad_text", message: "The text has characters that can't be saved." } }, { status: 400 });
  console.error("[api] unexpected error", e);
  const place = req instanceof Request ? `${req.method} ${new URL(req.url).pathname.replace(/\/[^/]*\d[^/]{3,}/g, "/:id")}` : "API";
  after(() => noteProblem("server", place, messageOf(e))); // after the answer, so the customer doesn't wait for it
  return NextResponse.json({ error: { code: "server_error", message: "Something went wrong. Please try again." } }, { status: 500 });
}

/** Text that Postgres can't hold: a zero character, or half of an emoji. It comes from bots or a broken app, not from a fault here. */
function unreadableText(e: unknown) {
  const { code, message } = e as { code?: string; message?: string };
  return code === "22021" || code === "22P05" || (code === "22P02" && /type json/.test(message ?? ""));
}

/** Wraps a handler so thrown ApiErrors become JSON error responses. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      // Every answer depends on the request. Without this the build tries to make some in advance, and
      // it failed now and then, depending on how fast the database answered (/api/store, 2026-12-22).
      await connection();
      await freshAreas();
      return await withActor(() => fn(...args));
    } catch (e) {
      unstable_rethrow(e); // let Next.js's own signals (like "render this per request") through
      return fail(e, args[0]);
    }
  };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const body = await req.json();
    if (!body || typeof body !== "object") throw new Error();
    return body as T;
  } catch {
    throw new ApiError(400, "bad_json", "Send a JSON object in the request body.");
  }
}

export function str(v: unknown, field: string, { max = 200, required = true } = {}): string {
  if (v === undefined || v === null || v === "") {
    if (required) throw new ApiError(400, "missing_field", `${field} is required.`);
    return "";
  }
  if (typeof v !== "string") throw new ApiError(400, "bad_field", `${field} must be text.`);
  const s = v.trim();
  if (s.length > max) throw new ApiError(400, "bad_field", `${field} is too long (max ${max}).`);
  return s;
}

export function int(v: unknown, field: string, min: number, max: number, fallback?: number): number {
  if ((v === undefined || v === null || v === "") && fallback !== undefined) return fallback;
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    throw new ApiError(400, "bad_field", `${field} must be a whole number from ${min} to ${max}.`);
  }
  return n;
}

/**
 * Client IP for rate limits. Vercel replaces x-forwarded-for with the real address. Render
 * keeps whatever the caller put there, so its own cf-connecting-ip (from Cloudflare) is used.
 */
export function clientIp(req: Request) {
  if (process.env.RENDER) return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()!.trim() || "local";
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}
