import { NextResponse } from 'next/server';
import { problems } from '@/lib/errors/error_info';

/** Lists every registered error id. Ported 1:1 from argon's SvelteKit route. */
export function GET() {
  return NextResponse.json([...problems.values()].map(x => x.id));
}
