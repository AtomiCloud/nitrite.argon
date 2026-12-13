import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Liveness for k8s / the Docker HEALTHCHECK. Does not call zinc or Logto. */
export function GET() {
  return NextResponse.json({ status: 'ok' });
}
