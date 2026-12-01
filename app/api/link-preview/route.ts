// app/api/link-preview/route.ts

import { NextResponse } from 'next/server';
import { fetchLinkPreview, isSafeExternalUrl } from '@/app/lib/utils/scrape-link-preview';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get('url');
  if (!url || !isSafeExternalUrl(url)) {
    return NextResponse.json(null);
  }
  const preview = await fetchLinkPreview(url);
  return NextResponse.json(preview);
}
