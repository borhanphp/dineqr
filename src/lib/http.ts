import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError } from "./auth";

/** Error with an HTTP status that is safe to show to the caller. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function parseBody<T extends z.ZodType>(
  req: NextRequest,
  schema: T
): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new HttpError(400, `${where}${issue?.message ?? "Invalid request."}`);
  }
  return result.data;
}

/** Converts thrown errors into JSON responses without leaking internals. */
export function jsonError(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}


// ---------------------------------------------------------------------------
// Fixed-window rate limiter.
// With UPSTASH_REDIS_REST_URL/TOKEN set, counters live in Redis and are shared by
// all serverless instances. Otherwise they are kept in this process's memory,
// which is fine locally but only best-effort on Vercel.
// ---------------------------------------------------------------------------

const buckets = new Map<string, { count: number; resetAt: number }>();

function memoryHit(key: string, windowMs: number): { count: number; resetInMs: number } {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    }
    return { count: 1, resetInMs: windowMs };
  }
  bucket.count += 1;
  return { count: bucket.count, resetInMs: bucket.resetAt - now };
}

async function redisHit(
  url: string,
  token: string,
  key: string,
  windowMs: number
): Promise<{ count: number; resetInMs: number }> {
  const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["INCR", `rl:${key}`],
      ["PEXPIRE", `rl:${key}`, String(windowMs), "NX"],
      ["PTTL", `rl:${key}`],
    ]),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash responded ${res.status}`);
  const [incr, , pttl] = (await res.json()) as Array<{ result?: number; error?: string }>;
  if (incr?.error) throw new Error(incr.error);
  return { count: Number(incr?.result ?? 0), resetInMs: Math.max(Number(pttl?.result ?? windowMs), 0) };
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  let hit: { count: number; resetInMs: number };
  try {
    hit = url && token ? await redisHit(url, token, key, windowMs) : memoryHit(key, windowMs);
  } catch (err) {
    // Never block real customers because the limiter's store is down.
    console.error("Rate limiter unavailable, falling back to memory:", err);
    hit = memoryHit(key, windowMs);
  }
  if (hit.count > limit) {
    const retryMin = Math.max(1, Math.ceil(hit.resetInMs / 60000));
    throw new HttpError(429, `Too many attempts. Please try again in ${retryMin} minute(s).`);
  }
}
