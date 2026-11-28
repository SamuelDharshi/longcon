import { NextResponse } from "next/server";
import { z } from "zod";
import { carry, restoreCarried } from "./carry";

export async function handle<T extends z.ZodTypeAny>(req: Request, schema: T, fn: (body: z.infer<T>) => Promise<unknown> | unknown) {
  try {
    const body = schema.parse(await req.json());
    return NextResponse.json(await fn(body));
  } catch (e) {
    const message = e instanceof z.ZodError ? e.issues.map((i) => i.message).join(", ") : String((e as Error).message ?? e);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Like handle(), for requests that continue a month: the carried state is restored first and returned updated. */
export async function handleMonth<T extends z.ZodTypeAny>(req: Request, schema: T, fn: (body: z.infer<T>) => Promise<object>) {
  const raw = (await req.clone().json().catch(() => ({}))) as { state?: unknown; sessionId?: string };
  return handle(req, schema, async (body: z.infer<T>) => {
    const sessionId = (body as { sessionId: string }).sessionId;
    await restoreCarried(raw.state, sessionId);
    const result = await fn(body);
    return { ...result, ...(await carry(sessionId)) };
  });
}

export function fail(e: unknown) {
  return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 500 });
}

export const player = z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, - or _");
