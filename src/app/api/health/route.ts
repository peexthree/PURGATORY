import { NextResponse } from 'next/server';
import { getGameRepository } from '@/db';

export async function GET() {
  try {
    const repo = getGameRepository();
    const sets = await repo.getAllPublishedSets();
    return NextResponse.json({
      ok: true,
      cases: sets.length,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
