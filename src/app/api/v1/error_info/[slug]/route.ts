import { NextResponse } from 'next/server';
import type { ErrorInfoResp } from '@/lib/errors/error_info';
import { problems } from '@/lib/errors/error_info';
import schemas from '@/lib/errors/schema.json';

/**
 * One registered error: `{ id, version, schema, title }`. Unknown ids answer
 * 404 `{ message: "Error '<slug>' not found" }` (SvelteKit's `error()` JSON shape).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const problem = [...problems.values()].find(x => x.id === slug);
  if (problem == undefined) {
    return NextResponse.json({ message: `Error '${slug}' not found` }, { status: 404 });
  }
  const schema = (schemas as Record<string, object>)[problem.schemaKey];
  const errInfo = {
    id: problem.id,
    version: problem.version,
    schema,
    title: problem.title,
  } satisfies ErrorInfoResp;
  return NextResponse.json(errInfo);
}
