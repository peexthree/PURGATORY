import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: 'Supabase Auth is not configured' }, { status: 501 });
  }

  try {
    const body = (await req.json()) as {
      accessToken?: string;
      anonId?: string;
    };

    if (!body.accessToken || !body.anonId) {
      return NextResponse.json({ error: 'Missing accessToken or anonId' }, { status: 400 });
    }

    const supabase = createClient(url, anonKey);
    const { data, error } = await supabase.auth.getUser(body.accessToken);
    if (error || !data.user) {
      return NextResponse.json({ error: 'Invalid auth token' }, { status: 401 });
    }

    const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    const displayName =
      (typeof meta.full_name === 'string' && meta.full_name) ||
      (typeof meta.name === 'string' && meta.name) ||
      (data.user.email ? data.user.email.split('@')[0] : 'Pilgrim');
    const avatarUrl = typeof meta.avatar_url === 'string' ? meta.avatar_url : null;

    const repo = getGameRepository();
    const { linkedAnonId } = await repo.syncUserProfile({
      userId: data.user.id,
      displayName: displayName.slice(0, 60),
      avatarUrl,
      anonId: body.anonId,
    });

    return NextResponse.json({
      userId: data.user.id,
      displayName,
      avatarUrl,
      linkedAnonId,
    });
  } catch {
    return NextResponse.json({ error: 'Auth sync failed' }, { status: 500 });
  }
}
