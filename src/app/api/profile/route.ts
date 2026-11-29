import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';

export async function GET(req: NextRequest) {
  try {
    const anonId = req.nextUrl.searchParams.get('anonId')?.trim() ?? '';
    const userId = req.nextUrl.searchParams.get('userId')?.trim() || null;

    if (!anonId || anonId.length < 8 || anonId.length > 64) {
      return NextResponse.json({ error: 'Valid anonId is required' }, { status: 400 });
    }

    const repo = getGameRepository();
    const profile = await repo.getAccountProfile({ anonId, userId });
    return NextResponse.json(profile);
  } catch {
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      anonId?: string;
      accessToken?: string | null;
      displayName?: string;
      bio?: string;
    };

    const anonId = (body.anonId ?? '').trim();
    if (!anonId || anonId.length < 8 || anonId.length > 64) {
      return NextResponse.json({ error: 'Valid anonId is required' }, { status: 400 });
    }

    let verifiedUserId: string | null = null;
    if (body.accessToken) {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (url && anonKey) {
        const supabase = createClient(url, anonKey);
        const { data } = await supabase.auth.getUser(body.accessToken);
        verifiedUserId = data.user?.id ?? null;
      }
    }

    const repo = getGameRepository();
    const updated = await repo.updateAccountProfile({
      anonId,
      userId: verifiedUserId,
      displayName: body.displayName ?? '',
      bio: body.bio ?? '',
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: 'Failed to save profile' }, { status: 500 });
  }
}
