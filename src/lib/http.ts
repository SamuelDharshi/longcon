import { NextResponse } from "next/server";
import { z } from "zod";

export async function handle<T extends z.ZodTypeAny>(req: Request, schema: T, fn: (body: z.infer<T>) => Promise<unknown> | unknown) {
  try {
    const body = schema.parse(await req.json());
    return NextResponse.json(await fn(body));
  } catch (e) {
    const message = e instanceof z.ZodError ? e.issues.map((i) => i.message).join(", ") : String((e as Error).message ?? e);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export function fail(e: unknown) {
  return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 500 });
}

export const player = z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, - or _");
